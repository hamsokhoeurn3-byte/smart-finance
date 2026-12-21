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
  roundDec,
  serializeMovement,
  serializeProduct,
  validateUnitCostCap,
} from "@/lib/business-inventory";

const D = Prisma.Decimal;

const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  sku: z.string().trim().max(64).nullable().optional(),
  barcode: z.string().trim().max(64).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  brand: z.string().trim().max(100).nullable().optional(),
  categoryId: z.string().trim().max(191).nullable().optional(),
  unit: z.enum(PRODUCT_UNITS).optional(),
  costCurrency: z.enum(["USD", "KHR"]).optional(),
  purchaseCost: z.coerce.number().finite().min(0).optional(),
  sellingCurrency: z.enum(["USD", "KHR"]).optional(),
  sellingPrice: z.coerce.number().finite().min(0).optional(),
  minStock: z.coerce.number().finite().min(0).max(10000000).optional(),
  maxStock: z.coerce.number().finite().min(0).max(10000000).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string; productId: string }> }
) {
  const { id, productId } = await context.params;
  const auth = await requireBusinessAccess(id, "products:view");
  if (!auth.ok) return auth.error;

  const canViewCosts = hasBusinessPermission(
    auth.membership.role,
    "products:view_costs"
  );
  const canViewInventory = hasBusinessPermission(
    auth.membership.role,
    "inventory:view"
  );

  const product = await prisma.product.findFirst({
    where: { id: productId, businessId: auth.business.id },
    include: { category: { select: { id: true, name: true, status: true } } },
  });
  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const movements = canViewInventory
    ? await prisma.stockMovement.findMany({
        where: { businessId: auth.business.id, productId: product.id },
        include: { actor: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 25,
      })
    : [];

  return NextResponse.json({
    product: serializeProduct(product, canViewCosts),
    recentMovements: movements.map((m) => serializeMovement(m, canViewCosts)),
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; productId: string }> }
) {
  const { id, productId } = await context.params;
  const auth = await requireBusinessAccess(id, "products:manage");
  if (!auth.ok) return auth.error;

  const rawBody = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  // Strictly reject direct stockQty or averageCostBase tampering
  if ("stockQty" in rawBody || "averageCostBase" in rawBody) {
    return NextResponse.json(
      {
        error:
          "Direct edits to stockQty or averageCostBase are forbidden. Post an inventory StockMovement instead.",
        code: "DIRECT_STOCK_UPDATE_FORBIDDEN",
      },
      { status: 400 }
    );
  }

  const parsed = updateProductSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product update." },
      { status: 400 }
    );
  }

  const existing = await prisma.product.findFirst({
    where: { id: productId, businessId: auth.business.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const data = parsed.data;

  // Block archiving while stockQty > 0
  if (data.status === "ARCHIVED" && new D(existing.stockQty).gt(0)) {
    return NextResponse.json(
      {
        error: `Cannot archive "${existing.name}" while stock quantity is ${new D(existing.stockQty).toFixed(3)}. Post a stock-out adjustment to zero first.`,
        code: "PRODUCT_HAS_STOCK",
      },
      { status: 400 }
    );
  }

  const nextMin =
    data.minStock !== undefined ? roundDec(new D(data.minStock), 3) : new D(existing.minStock);
  const nextMax =
    data.maxStock === undefined
      ? existing.maxStock !== null
        ? new D(existing.maxStock)
        : null
      : data.maxStock === null
        ? null
        : roundDec(new D(data.maxStock), 3);

  if (nextMax !== null && nextMax.lt(nextMin)) {
    return NextResponse.json(
      { error: "Maximum stock cannot be less than minimum stock.", code: "INVALID_STOCK_BOUNDS" },
      { status: 400 }
    );
  }

  const nextCostCurrency = data.costCurrency ?? existing.costCurrency;
  if (data.purchaseCost !== undefined) {
    const cap = validateUnitCostCap(new D(data.purchaseCost), nextCostCurrency);
    if (!cap.ok) {
      return NextResponse.json({ error: cap.error, code: "INVALID_UNIT_COST" }, { status: 400 });
    }
  }

  // Validate category ownership & active status when changed
  const cleanCategoryId =
    data.categoryId === undefined
      ? undefined
      : data.categoryId && data.categoryId.length > 0
        ? data.categoryId
        : null;

  if (cleanCategoryId && cleanCategoryId !== existing.categoryId) {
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
        { error: "Cannot assign a product to an archived category.", code: "CATEGORY_ARCHIVED" },
        { status: 400 }
      );
    }
  }

  const cleanSku =
    data.sku === undefined ? undefined : data.sku && data.sku.length > 0 ? data.sku : null;
  const cleanBarcode =
    data.barcode === undefined ? undefined : data.barcode && data.barcode.length > 0 ? data.barcode : null;

  if (cleanSku && cleanSku !== existing.sku) {
    const dup = await prisma.product.findUnique({
      where: { businessId_sku: { businessId: auth.business.id, sku: cleanSku } },
    });
    if (dup) {
      return NextResponse.json(
        { error: `SKU "${cleanSku}" already exists in this business.`, code: "DUPLICATE_SKU" },
        { status: 409 }
      );
    }
  }
  if (cleanBarcode && cleanBarcode !== existing.barcode) {
    const dup = await prisma.product.findUnique({
      where: { businessId_barcode: { businessId: auth.business.id, barcode: cleanBarcode } },
    });
    if (dup) {
      return NextResponse.json(
        { error: `Barcode "${cleanBarcode}" already exists in this business.`, code: "DUPLICATE_BARCODE" },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const prod = await tx.product.update({
      where: { id: existing.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(cleanSku !== undefined ? { sku: cleanSku } : {}),
        ...(cleanBarcode !== undefined ? { barcode: cleanBarcode } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.brand !== undefined ? { brand: data.brand || null } : {}),
        ...(cleanCategoryId !== undefined ? { categoryId: cleanCategoryId } : {}),
        ...(data.unit !== undefined ? { unit: data.unit } : {}),
        ...(data.costCurrency !== undefined ? { costCurrency: data.costCurrency } : {}),
        ...(data.purchaseCost !== undefined
          ? { purchaseCost: roundDec(new D(data.purchaseCost), 2) }
          : {}),
        ...(data.sellingCurrency !== undefined ? { sellingCurrency: data.sellingCurrency } : {}),
        ...(data.sellingPrice !== undefined
          ? { sellingPrice: roundDec(new D(data.sellingPrice), 2) }
          : {}),
        ...(data.minStock !== undefined ? { minStock: nextMin } : {}),
        ...(data.maxStock !== undefined ? { maxStock: nextMax } : {}),
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
      include: { category: { select: { id: true, name: true, status: true } } },
    });

    const priceOrCostChanged =
      Number(existing.purchaseCost) !== Number(prod.purchaseCost) ||
      Number(existing.sellingPrice) !== Number(prod.sellingPrice) ||
      existing.costCurrency !== prod.costCurrency ||
      existing.sellingCurrency !== prod.sellingCurrency;

    await recordBusinessAudit(
      {
        businessId: auth.business.id,
        actorId: auth.user.id,
        action: priceOrCostChanged
          ? "PRODUCT_PRICE_OR_COST_UPDATED"
          : data.status === "ARCHIVED"
            ? "PRODUCT_ARCHIVED"
            : "PRODUCT_UPDATED",
        targetType: "product",
        targetId: prod.id,
        summary: `Updated product "${prod.name}"`,
        metadata: {
          previous: {
            name: existing.name,
            status: existing.status,
            costCurrency: existing.costCurrency,
            purchaseCost: Number(existing.purchaseCost),
            sellingCurrency: existing.sellingCurrency,
            sellingPrice: Number(existing.sellingPrice),
          },
          updated: {
            name: prod.name,
            status: prod.status,
            costCurrency: prod.costCurrency,
            purchaseCost: Number(prod.purchaseCost),
            sellingCurrency: prod.sellingCurrency,
            sellingPrice: Number(prod.sellingPrice),
          },
        },
      },
      tx
    );

    return prod;
  });

  return NextResponse.json({ product: serializeProduct(updated, true) });
}
