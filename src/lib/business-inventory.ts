import {
  Prisma,
  type BusinessCurrency,
  type Product,
  type StockMovement,
  type StockMovementType,
} from "@prisma/client";
import { recordBusinessAudit } from "@/lib/business-auth";

const D = Prisma.Decimal;

export const MAX_MOVEMENT_QTY = new D("1000000.000");
export const MAX_STOCK_QTY = new D("10000000.000");
export const MAX_UNIT_COST_USD = new D("100000.0000");
export const MAX_UNIT_COST_KHR = new D("500000000.0000");
export const MAX_TOTAL_COST_BASE = new D("9999999999.9999");

export const INBOUND_MOVEMENT_TYPES: ReadonlySet<StockMovementType> = new Set([
  "INITIAL_STOCK",
  "STOCK_IN",
  "ADJUSTMENT_IN",
  "RETURN_IN",
  "PURCHASE_IN",
  "TRANSFER_IN",
]);

export const OUTBOUND_MOVEMENT_TYPES: ReadonlySet<StockMovementType> = new Set([
  "STOCK_OUT",
  "ADJUSTMENT_OUT",
  "SALE_OUT",
  "TRANSFER_OUT",
]);

export const PRODUCT_UNITS = [
  "PIECE",
  "BOTTLE",
  "BOX",
  "PACK",
  "KG",
  "G",
  "LITER",
  "CARTON",
  "BAG",
] as const;

export function isInboundMovement(type: StockMovementType): boolean {
  return INBOUND_MOVEMENT_TYPES.has(type);
}

export function roundDec(value: Prisma.Decimal, scale: number): Prisma.Decimal {
  return new D(value.toDecimalPlaces(scale, Prisma.Decimal.ROUND_HALF_UP));
}

export function validateUnitCostCap(
  unitCostOriginal: Prisma.Decimal,
  currency: BusinessCurrency
): { ok: true } | { ok: false; error: string } {
  if (unitCostOriginal.isNegative()) {
    return { ok: false, error: "Unit cost cannot be negative." };
  }
  const max = currency === "KHR" ? MAX_UNIT_COST_KHR : MAX_UNIT_COST_USD;
  if (unitCostOriginal.gt(max)) {
    return {
      ok: false,
      error: `Unit cost exceeds maximum allowed limit (${max.toFixed(2)} ${currency}).`,
    };
  }
  return { ok: true };
}

/**
 * Converts an original unit cost to the Business base currency at DECIMAL(14,4) precision.
 * Never applies KHR cash tender rounding to internal inventory costs.
 */
export function convertUnitCostToBase(
  unitCostOriginal: Prisma.Decimal,
  originalCurrency: BusinessCurrency,
  baseCurrency: BusinessCurrency,
  exchangeRateUsed: Prisma.Decimal
): { unitCostBase: Prisma.Decimal; effectiveRate: Prisma.Decimal } {
  if (originalCurrency === baseCurrency) {
    return {
      unitCostBase: roundDec(unitCostOriginal, 4),
      effectiveRate: new D("1.00"),
    };
  }
  if (originalCurrency === "KHR" && baseCurrency === "USD") {
    return {
      unitCostBase: roundDec(unitCostOriginal.div(exchangeRateUsed), 4),
      effectiveRate: roundDec(exchangeRateUsed, 2),
    };
  }
  // USD -> KHR
  return {
    unitCostBase: roundDec(unitCostOriginal.mul(exchangeRateUsed), 4),
    effectiveRate: roundDec(exchangeRateUsed, 2),
  };
}

/**
 * Exact Weighted Average Cost (WAC) formula in Prisma.Decimal (4 decimal places).
 * C_new = Q_0 == 0 ? c_in : round_4((Q_0 * C_0 + q * c_in) / (Q_0 + q))
 */
export function computeInboundWac(
  previousQty: Prisma.Decimal,
  previousAvgCostBase: Prisma.Decimal,
  quantity: Prisma.Decimal,
  unitCostBase: Prisma.Decimal
): Prisma.Decimal {
  if (previousQty.lte(0)) {
    return roundDec(unitCostBase, 4);
  }
  const existingValue = previousQty.mul(previousAvgCostBase);
  const incomingValue = quantity.mul(unitCostBase);
  const totalQty = previousQty.add(quantity);
  return roundDec(existingValue.add(incomingValue).div(totalQty), 4);
}

export async function lockProductRow(
  tx: Prisma.TransactionClient,
  businessId: string,
  productId: string
): Promise<boolean> {
  const rows = await tx.$queryRawUnsafe<Array<{ id: string }>>(
    "SELECT id FROM `Product` WHERE id = ? AND businessId = ? FOR UPDATE",
    productId,
    businessId
  );
  return rows.length > 0;
}

export interface PostStockMovementParams {
  businessId: string;
  baseCurrency: BusinessCurrency;
  defaultExchangeRate: Prisma.Decimal;
  productId: string;
  movementType: StockMovementType;
  quantity: Prisma.Decimal | string | number;
  originalCurrency?: BusinessCurrency;
  unitCostOriginal?: Prisma.Decimal | string | number | null;
  exchangeRateUsed?: Prisma.Decimal | string | number | null;
  locationCode?: string;
  sourceType?: string | null;
  sourceId?: string | null;
  reason: string;
  actorId: string;
  idempotencyKey?: string | null;
  allowOverMaxStock?: boolean;
}

export type PostStockMovementResult =
  | {
      ok: true;
      reused: boolean;
      movement: StockMovement;
      product: Product;
    }
  | {
      ok: false;
      status: number;
      code: string;
      error: string;
    };

/**
 * Concurrency-safe, atomic stock movement engine using InnoDB row locks and Prisma.Decimal.
 * Enforces:
 * - Product row lock (SELECT ... FOR UPDATE)
 * - Idempotency key deduplication per business
 * - Positive quantity & upper bounds + DECIMAL(14,4) totalCostBase overflow protection
 * - Strict non-negative stock
 * - maxStock guardrail on inbound movements
 * - Exact inbound WAC recalculation & unchanged outbound WAC
 */
export async function postStockMovementInTx(
  tx: Prisma.TransactionClient,
  params: PostStockMovementParams
): Promise<PostStockMovementResult> {
  const qty = roundDec(new D(params.quantity), 3);
  if (qty.lte(0) || qty.gt(MAX_MOVEMENT_QTY)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_QUANTITY",
      error: `Quantity must be greater than 0 and at most ${MAX_MOVEMENT_QTY.toFixed(0)}.`,
    };
  }

  // 1. Acquire InnoDB row lock on the target Product (strictly scoped to businessId)
  const locked = await lockProductRow(tx, params.businessId, params.productId);
  if (!locked) {
    return {
      ok: false,
      status: 404,
      code: "PRODUCT_NOT_FOUND",
      error: "Product not found in this business workspace.",
    };
  }

  // 2. Idempotency check AFTER lock to prevent concurrent duplicate posting
  const cleanKey = params.idempotencyKey?.trim() || null;
  if (cleanKey) {
    const existing = await tx.stockMovement.findUnique({
      where: {
        businessId_idempotencyKey: {
          businessId: params.businessId,
          idempotencyKey: cleanKey,
        },
      },
    });
    if (existing) {
      const currentProd = await tx.product.findUniqueOrThrow({
        where: { id: existing.productId },
      });
      return { ok: true, reused: true, movement: existing, product: currentProd };
    }
  }

  const product = await tx.product.findFirst({
    where: { id: params.productId, businessId: params.businessId },
  });
  if (!product) {
    return {
      ok: false,
      status: 404,
      code: "PRODUCT_NOT_FOUND",
      error: "Product not found in this business workspace.",
    };
  }

  if (product.status === "ARCHIVED") {
    return {
      ok: false,
      status: 400,
      code: "PRODUCT_ARCHIVED",
      error: "Cannot post stock movements for an archived product.",
    };
  }

  const previousQty = new D(product.stockQty);
  const previousAvgCostBase = new D(product.averageCostBase);
  const inbound = isInboundMovement(params.movementType);

  let newQty: Prisma.Decimal;
  let quantityDelta: Prisma.Decimal;
  let originalCurrency: BusinessCurrency;
  let unitCostOriginal: Prisma.Decimal;
  let effectiveRate: Prisma.Decimal;
  let unitCostBase: Prisma.Decimal;
  let totalCostBase: Prisma.Decimal;
  let newAvgCostBase: Prisma.Decimal;

  if (inbound) {
    quantityDelta = qty;
    newQty = roundDec(previousQty.add(qty), 3);

    if (newQty.gt(MAX_STOCK_QTY)) {
      return {
        ok: false,
        status: 400,
        code: "VALUE_OVERFLOW",
        error: `Resulting stock (${newQty.toFixed(3)}) exceeds maximum stock capacity (${MAX_STOCK_QTY.toFixed(0)}).`,
      };
    }

    if (
      product.maxStock !== null &&
      !params.allowOverMaxStock &&
      newQty.gt(new D(product.maxStock))
    ) {
      return {
        ok: false,
        status: 400,
        code: "MAX_STOCK_EXCEEDED",
        error: `Resulting stock (${newQty.toFixed(3)}) exceeds maximum stock limit (${new D(product.maxStock).toFixed(3)}).`,
      };
    }

    originalCurrency = params.originalCurrency ?? params.baseCurrency;
    const rawUnitCost =
      params.unitCostOriginal !== undefined && params.unitCostOriginal !== null
        ? new D(params.unitCostOriginal)
        : previousAvgCostBase;

    const capCheck = validateUnitCostCap(rawUnitCost, originalCurrency);
    if (!capCheck.ok) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_UNIT_COST",
        error: capCheck.error,
      };
    }

    unitCostOriginal = roundDec(rawUnitCost, 4);
    const rateInput =
      params.exchangeRateUsed !== undefined && params.exchangeRateUsed !== null
        ? new D(params.exchangeRateUsed)
        : new D(params.defaultExchangeRate);
    if (rateInput.lte(0)) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_EXCHANGE_RATE",
        error: "Exchange rate must be greater than zero.",
      };
    }

    const converted = convertUnitCostToBase(
      unitCostOriginal,
      originalCurrency,
      params.baseCurrency,
      rateInput
    );
    unitCostBase = converted.unitCostBase;
    effectiveRate = converted.effectiveRate;

    totalCostBase = roundDec(qty.mul(unitCostBase), 4);
    if (totalCostBase.gt(MAX_TOTAL_COST_BASE)) {
      return {
        ok: false,
        status: 400,
        code: "VALUE_OVERFLOW",
        error: `Total movement cost (${totalCostBase.toFixed(4)}) exceeds DECIMAL(14,4) limit.`,
      };
    }

    newAvgCostBase = computeInboundWac(
      previousQty,
      previousAvgCostBase,
      qty,
      unitCostBase
    );
  } else {
    // Outbound movement: never modifies WAC; unitCostBase = previousAvgCostBase
    if (previousQty.lt(qty)) {
      return {
        ok: false,
        status: 400,
        code: "INSUFFICIENT_STOCK",
        error: `Insufficient stock for "${product.name}". Available: ${previousQty.toFixed(3)}, requested: ${qty.toFixed(3)}.`,
      };
    }

    quantityDelta = qty.neg();
    newQty = roundDec(previousQty.sub(qty), 3);
    originalCurrency = params.baseCurrency;
    unitCostOriginal = roundDec(previousAvgCostBase, 4);
    effectiveRate = new D("1.00");
    unitCostBase = roundDec(previousAvgCostBase, 4);
    totalCostBase = roundDec(qty.mul(previousAvgCostBase), 4);
    if (totalCostBase.gt(MAX_TOTAL_COST_BASE)) {
      return {
        ok: false,
        status: 400,
        code: "VALUE_OVERFLOW",
        error: `Total movement cost (${totalCostBase.toFixed(4)}) exceeds DECIMAL(14,4) limit.`,
      };
    }
    newAvgCostBase = previousAvgCostBase;
  }

  const movement = await tx.stockMovement.create({
    data: {
      businessId: params.businessId,
      productId: product.id,
      locationCode: (params.locationCode || "MAIN").slice(0, 40),
      movementType: params.movementType,
      quantity: qty,
      quantityDelta,
      previousQty,
      newQty,
      originalCurrency,
      unitCostOriginal,
      exchangeRateUsed: effectiveRate,
      unitCostBase,
      totalCostBase,
      previousAvgCostBase,
      newAvgCostBase,
      sourceType: params.sourceType || null,
      sourceId: params.sourceId || null,
      reason: params.reason.trim().slice(0, 255),
      actorId: params.actorId,
      idempotencyKey: cleanKey,
    },
  });

  const updatedProduct = await tx.product.update({
    where: { id: product.id },
    data: {
      stockQty: newQty,
      averageCostBase: newAvgCostBase,
      ...(inbound &&
      params.unitCostOriginal !== undefined &&
      params.unitCostOriginal !== null
        ? {
            costCurrency: originalCurrency,
            purchaseCost: roundDec(unitCostOriginal, 2),
          }
        : {}),
    },
  });

  await recordBusinessAudit(
    {
      businessId: params.businessId,
      actorId: params.actorId,
      action: `STOCK_${params.movementType}`,
      targetType: "product",
      targetId: product.id,
      summary: `${params.movementType} ${qty.toFixed(3)} ${product.unit} on "${product.name}" (${previousQty.toFixed(3)} → ${newQty.toFixed(3)})`,
      metadata: {
        movementId: movement.id,
        movementType: params.movementType,
        quantity: qty.toFixed(3),
        previousQty: previousQty.toFixed(3),
        newQty: newQty.toFixed(3),
        previousAvgCostBase: previousAvgCostBase.toFixed(4),
        newAvgCostBase: newAvgCostBase.toFixed(4),
        reason: params.reason,
      },
    },
    tx
  );

  return { ok: true, reused: false, movement, product: updatedProduct };
}

export function serializeProduct(
  p: Product & { category?: { id: string; name: string; status: string } | null },
  canViewCosts: boolean
) {
  const base = {
    id: p.id,
    businessId: p.businessId,
    categoryId: p.categoryId,
    category: p.category
      ? { id: p.category.id, name: p.category.name, status: p.category.status }
      : null,
    name: p.name,
    sku: p.sku,
    barcode: p.barcode,
    description: p.description,
    brand: p.brand,
    unit: p.unit,
    sellingCurrency: p.sellingCurrency,
    sellingPrice: Number(p.sellingPrice),
    stockQty: Number(p.stockQty),
    minStock: Number(p.minStock),
    maxStock: p.maxStock !== null ? Number(p.maxStock) : null,
    isLowStock: new D(p.stockQty).lte(new D(p.minStock)),
    imageUrl: p.imageUrl,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };

  if (!canViewCosts) {
    return base;
  }

  const valuationBase = roundDec(
    new D(p.stockQty).mul(new D(p.averageCostBase)),
    4
  );

  return {
    ...base,
    costCurrency: p.costCurrency,
    purchaseCost: Number(p.purchaseCost),
    averageCostBase: Number(p.averageCostBase),
    inventoryValueBase: Number(valuationBase),
  };
}

export function serializeMovement(
  m: StockMovement & {
    product?: { id: string; name: string; sku: string | null; unit: string } | null;
    actor?: { id: string; name: string; email: string } | null;
  },
  canViewCosts: boolean
) {
  const base = {
    id: m.id,
    businessId: m.businessId,
    productId: m.productId,
    product: m.product ?? null,
    locationCode: m.locationCode,
    movementType: m.movementType,
    quantity: Number(m.quantity),
    quantityDelta: Number(m.quantityDelta),
    previousQty: Number(m.previousQty),
    newQty: Number(m.newQty),
    sourceType: m.sourceType,
    sourceId: m.sourceId,
    reason: m.reason,
    actor: m.actor ?? null,
    idempotencyKey: m.idempotencyKey,
    createdAt: m.createdAt.toISOString(),
  };

  if (!canViewCosts) {
    return base;
  }

  return {
    ...base,
    originalCurrency: m.originalCurrency,
    unitCostOriginal: Number(m.unitCostOriginal),
    exchangeRateUsed: Number(m.exchangeRateUsed),
    unitCostBase: Number(m.unitCostBase),
    totalCostBase: Number(m.totalCostBase),
    previousAvgCostBase: Number(m.previousAvgCostBase),
    newAvgCostBase: Number(m.newAvgCostBase),
  };
}
