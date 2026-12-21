import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  hasBusinessPermission,
  requireBusinessAccess,
} from "@/lib/business-auth";
import {
  postStockMovementInTx,
  serializeMovement,
  serializeProduct,
} from "@/lib/business-inventory";

const D = Prisma.Decimal;

const movementSchema = z.object({
  productId: z.string().trim().min(1, "Product is required.").max(191),
  movementType: z.enum([
    "STOCK_IN",
    "STOCK_OUT",
    "ADJUSTMENT_IN",
    "ADJUSTMENT_OUT",
    "RETURN_IN",
    "TRANSFER_IN",
    "TRANSFER_OUT",
  ]),
  quantity: z.coerce.number().finite().positive("Quantity must be greater than 0."),
  originalCurrency: z.enum(["USD", "KHR"]).optional(),
  unitCostOriginal: z.coerce.number().finite().min(0).optional().nullable(),
  exchangeRateUsed: z.coerce.number().finite().min(100).max(50000).optional().nullable(),
  locationCode: z.string().trim().min(1).max(40).optional(),
  sourceType: z.string().trim().max(40).optional().nullable(),
  sourceId: z.string().trim().max(191).optional().nullable(),
  reason: z.string().trim().min(2, "Reason is required.").max(255),
  idempotencyKey: z.string().trim().max(100).optional().nullable(),
  allowOverMaxStock: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "inventory:adjust");
  if (!auth.ok) return auth.error;

  const canViewCosts = hasBusinessPermission(
    auth.membership.role,
    "products:view_costs"
  );
  const canManageProducts = hasBusinessPermission(
    auth.membership.role,
    "products:manage"
  );

  const body = await req.json().catch(() => ({}));
  const parsed = movementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid stock movement." },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // STOCK_CLERK cannot override unit cost or bypass maxStock limits
  if (
    !canViewCosts &&
    data.unitCostOriginal !== undefined &&
    data.unitCostOriginal !== null
  ) {
    return NextResponse.json(
      {
        error: "Your role does not have permission to set or override unit costs.",
        code: "COST_OVERRIDE_FORBIDDEN",
      },
      { status: 403 }
    );
  }

  if (!canManageProducts && data.allowOverMaxStock) {
    return NextResponse.json(
      {
        error: "Only OWNER or MANAGER can override maximum stock limits.",
        code: "MAX_STOCK_OVERRIDE_FORBIDDEN",
      },
      { status: 403 }
    );
  }

  const result = await prisma.$transaction((tx) =>
    postStockMovementInTx(tx, {
      businessId: auth.business.id,
      baseCurrency: auth.business.baseCurrency,
      defaultExchangeRate: new D(auth.business.defaultExchangeRate),
      productId: data.productId,
      movementType: data.movementType,
      quantity: data.quantity,
      originalCurrency: data.originalCurrency,
      unitCostOriginal: data.unitCostOriginal,
      exchangeRateUsed: data.exchangeRateUsed,
      locationCode: data.locationCode,
      sourceType: data.sourceType,
      sourceId: data.sourceId,
      reason: data.reason,
      actorId: auth.user.id,
      idempotencyKey: data.idempotencyKey,
      allowOverMaxStock: data.allowOverMaxStock,
    })
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status }
    );
  }

  return NextResponse.json(
    {
      reused: result.reused,
      movement: serializeMovement(result.movement, canViewCosts),
      product: serializeProduct(result.product, canViewCosts),
    },
    { status: result.reused ? 200 : 201 }
  );
}
