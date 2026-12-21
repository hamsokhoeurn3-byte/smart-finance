import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/business-auth";
import { roundDec } from "@/lib/business-inventory";

const D = Prisma.Decimal;

/**
 * Reconciles cached Product.stockQty against the authoritative append-only StockMovement ledger.
 * Never silently mutates cached stockQty — reports exact variances for owner/manager review.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "inventory:view");
  if (!auth.ok) return auth.error;

  const [products, grouped] = await Promise.all([
    prisma.product.findMany({
      where: { businessId: auth.business.id },
      select: { id: true, name: true, sku: true, unit: true, stockQty: true, status: true },
      orderBy: { name: "asc" },
    }),
    prisma.stockMovement.groupBy({
      by: ["productId"],
      where: { businessId: auth.business.id },
      _sum: { quantityDelta: true },
      _count: { _all: true },
    }),
  ]);

  const sumMap = new Map<string, { ledgerQty: Prisma.Decimal; count: number }>();
  for (const row of grouped) {
    sumMap.set(row.productId, {
      ledgerQty: roundDec(new D(row._sum.quantityDelta ?? 0), 3),
      count: row._count._all,
    });
  }

  const items = products.map((p) => {
    const cachedQty = roundDec(new D(p.stockQty), 3);
    const ledger = sumMap.get(p.id) ?? { ledgerQty: new D("0.000"), count: 0 };
    const variance = roundDec(cachedQty.sub(ledger.ledgerQty), 3);
    return {
      productId: p.id,
      name: p.name,
      sku: p.sku,
      unit: p.unit,
      status: p.status,
      cachedQty: Number(cachedQty),
      ledgerQty: Number(ledger.ledgerQty),
      variance: Number(variance),
      movementCount: ledger.count,
      reconciled: variance.eq(0),
    };
  });

  const mismatchCount = items.filter((i) => !i.reconciled).length;

  return NextResponse.json({
    status: mismatchCount === 0 ? "MATCHED" : "MISMATCH",
    checkedProducts: items.length,
    mismatchCount,
    items,
  });
}
