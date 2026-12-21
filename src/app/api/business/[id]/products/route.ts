import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  hasBusinessPermission,
  recordBusinessAudit,
  requireBusinessAccess,
} from "@/lib/business-auth";
import {
  PRODUCT_UNITS,
  convertUnitCostToBase,
  postStockMovementInTx,
  roundDec,
  serializeProduct,
  validateUnitCostCap,
} from "@/lib/business-inventory";

const D = Prisma.Decimal;

const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name must be at least 2 characters.").max(150),
  sku: z.string().trim().max(64).optional().nullable(),
  barcode: z.string().trim().max(64).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  brand: z.string().trim().max(100).optional().nullable(),
  categoryId: z.string().trim().max(191).optional().nullable(),
  unit: z.enum(PRODUCT_UNITS).default("PIECE"),
  costCurrency: z.enum(["USD", "KHR"]).optional(),
  purchaseCost: z.coerce.number().finite().min(0).default(0),
  sellingCurrency: z.enum(["USD", "KHR"]).optional(),
  sellingPrice: z.coerce.number().finite().min(0).default(0),
  initialStock: z.coerce.number().finite().min(0).max(1000000).default(0),
  minStock: z.coerce.number().finite().min(0).max(10000000).default(0),
  maxStock: z.coerce.number().finite().min(0).max(10000000).optional().nullable(),
  exchangeRateUsed: z.coerce.number().finite().min(100).max(50000).optional(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().max(100).optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "products:view");
  if (!auth.ok) return auth.error;

  const canViewCosts = hasBusinessPermission(
    auth.membership.role,
    "products:view_costs"
  );

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const categoryId = (searchParams.get("categoryId") || "").trim();
  const status = (searchParams.get("status") || "").trim().toUpperCase();
  const lowStockOnly = searchParams.get("lowStock") === "true";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "20", 10) || 20));

  const where: Prisma.ProductWhereInput = {
    businessId: auth.business.id,
    ...(categoryId ? { categoryId } : {}),
    ...(status === "ACTIVE" || status === "INACTIVE" || status === "ARCHIVED"
      ? { status: status as "ACTIVE" | "INACTIVE" | "ARCHIVED" }
      : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { sku: { contains: q } },
            { barcode: { contains: q } },
            { brand: { contains: q } },
          ],
        }
      : {}),
  };

  const allMatching = await prisma.product.findMany({
    where,
    include: {
      category: { select: { id: true, name: true, status: true } },
    },
    orderBy: [{ status: "asc" }, { name: "asc" }],
  });

  const filtered = lowStockOnly
    ? allMatching.filter(
        (p) => p.status === "ACTIVE" && new D(p.stockQty).lte(new D(p.minStock))
      )
    : allMatching;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * limit, safePage * limit);

  return NextResponse.json({
    products: paged.map((p) => serializeProduct(p, canViewCosts)),
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
    },
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "products:manage");
  if (!auth.ok) return auth.error;

  const body = await req.json().catch(() => ({}));
  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product data." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const cleanSku = data.sku && data.sku.length > 0 ? data.sku : null;
  const cleanBarcode = data.barcode && data.barcode.length > 0 ? data.barcode : null;
  const cleanCategoryId = data.categoryId && data.categoryId.length > 0 ? data.categoryId : null;
  const costCurrency = data.costCurrency ?? auth.business.baseCurrency;
  const sellingCurrency = data.sellingCurrency ?? auth.business.baseCurrency;

  const minStockDec = roundDec(new D(data.minStock), 3);
  const maxStockDec =
    data.maxStock !== undefined && data.maxStock !== null
      ? roundDec(new D(data.maxStock), 3)
      : null;

  if (maxStockDec !== null && maxStockDec.lt(minStockDec)) {
    return NextResponse.json(
      { error: "Maximum stock cannot be less than minimum stock.", code: "INVALID_STOCK_BOUNDS" },
      { status: 400 }
    );
  }

  const purchaseCostDec = roundDec(new D(data.purchaseCost), 4);
  const costCap = validateUnitCostCap(purchaseCostDec, costCurrency);
  if (!costCap.ok) {
    return NextResponse.json({ error: costCap.error, code: "INVALID_UNIT_COST" }, { status: 400 });
  }

  // Validate category belongs to this business and is ACTIVE
  if (cleanCategoryId) {
    const cat = await prisma.productCategory.findFirst({
      where: { id: cleanCategoryId, businessId: auth.business.id },
    });
    if (!cat) {
      return NextResponse.json(
        { error: "Selected category does not belong to this business.", code: "CATEGORY_NOT_FOUND" },
        { status: 404 }
      );
    }
    if (cat.status === "ARCHIVED") {
      return NextResponse.json(
        { error: "Cannot assign a new product to an archived category.", code: "CATEGORY_ARCHIVED" },
        { status: 400 }
      );
    }
  }

  // Check duplicate SKU / Barcode within the same business
  if (cleanSku) {
    const dupSku = await prisma.product.findUnique({
      where: { businessId_sku: { businessId: auth.business.id, sku: cleanSku } },
    });
    if (dupSku) {
      return NextResponse.json(
        { error: `SKU "${cleanSku}" already exists in this business.`, code: "DUPLICATE_SKU" },
        { status: 409 }
      );
    }
  }
  if (cleanBarcode) {
    const dupBarcode = await prisma.product.findUnique({
      where: { businessId_barcode: { businessId: auth.business.id, barcode: cleanBarcode } },
    });
    if (dupBarcode) {
      return NextResponse.json(
        { error: `Barcode "${cleanBarcode}" already exists in this business.`, code: "DUPLICATE_BARCODE" },
        { status: 409 }
      );
    }
  }

  const initialQtyDec = roundDec(new D(data.initialStock), 3);
  const rateDec = new D(data.exchangeRateUsed ?? auth.business.defaultExchangeRate);
  const { unitCostBase } = convertUnitCostToBase(
    purchaseCostDec,
    costCurrency,
    auth.business.baseCurrency,
    rateDec
  );

  // Atomic transaction: create Product + optional INITIAL_STOCK StockMovement + AuditLog
  const txResult = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        businessId: auth.business.id,
        categoryId: cleanCategoryId,
        name: data.name,
        sku: cleanSku,
        barcode: cleanBarcode,
        description: data.description || null,
        brand: data.brand || null,
        unit: data.unit,
        costCurrency,
        purchaseCost: roundDec(purchaseCostDec, 2),
        averageCostBase: initialQtyDec.gt(0) ? new D("0.0000") : unitCostBase,
        sellingCurrency,
        sellingPrice: roundDec(new D(data.sellingPrice), 2),
        stockQty: new D("0.000"),
        minStock: minStockDec,
        maxStock: maxStockDec,
        imageUrl: data.imageUrl || null,
        status: "ACTIVE",
      },
    });

    await recordBusinessAudit(
      {
        businessId: auth.business.id,
        actorId: auth.user.id,
        action: "PRODUCT_CREATED",
        targetType: "product",
        targetId: created.id,
        summary: `Created product "${created.name}" (${created.unit})`,
        metadata: {
          sku: created.sku,
          barcode: created.barcode,
          costCurrency: created.costCurrency,
          purchaseCost: Number(created.purchaseCost),
          sellingCurrency: created.sellingCurrency,
          sellingPrice: Number(created.sellingPrice),
          initialStock: initialQtyDec.toFixed(3),
        },
      },
      tx
    );

    if (initialQtyDec.gt(0)) {
      const moveRes = await postStockMovementInTx(tx, {
        businessId: auth.business.id,
        baseCurrency: auth.business.baseCurrency,
        defaultExchangeRate: new D(auth.business.defaultExchangeRate),
        productId: created.id,
        movementType: "INITIAL_STOCK",
        quantity: initialQtyDec,
        originalCurrency: costCurrency,
        unitCostOriginal: purchaseCostDec,
        exchangeRateUsed: rateDec,
        sourceType: "PRODUCT_INIT",
        sourceId: created.id,
        reason: "Initial stock upon product creation",
        actorId: auth.user.id,
        idempotencyKey: data.idempotencyKey || `init-${created.id}`,
      });

      if (!moveRes.ok) {
        // Throw custom error to force full Prisma transaction rollback!
        const err = new Error(moveRes.error) as Error & {
          status?: number;
          code?: string;
        };
        err.status = moveRes.status;
        err.code = moveRes.code;
        throw err;
      }

      const hydrated = await tx.product.findUniqueOrThrow({
        where: { id: created.id },
        include: { category: { select: { id: true, name: true, status: true } } },
      });
      return hydrated;
    }

    const hydrated = await tx.product.findUniqueOrThrow({
      where: { id: created.id },
      include: { category: { select: { id: true, name: true, status: true } } },
    });
    return hydrated;
  }).catch((err: unknown) => {
    const typed = err as { status?: number; code?: string; message?: string };
    if (typed.status && typed.code) {
      return {
        errorResponse: NextResponse.json(
          { error: typed.message || "Failed to post initial stock.", code: typed.code },
          { status: typed.status }
        ),
      };
    }
    throw err;
  });

  if ("errorResponse" in txResult) {
    return txResult.errorResponse;
  }

  return NextResponse.json(
    { product: serializeProduct(txResult, true) },
    { status: 201 }
  );
}
