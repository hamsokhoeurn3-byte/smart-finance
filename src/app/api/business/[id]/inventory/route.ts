import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  hasBusinessPermission,
  requireBusinessAccess,
} from "@/lib/business-auth";
import {
  roundDec,
  serializeMovement,
  serializeProduct,
} from "@/lib/business-inventory";

const D = Prisma.Decimal;

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "inventory:view");
  if (!auth.ok) return auth.error;

  const canViewCosts = hasBusinessPermission(
    auth.membership.role,
    "products:view_costs"
  );

  const { searchParams } = new URL(req.url);
  const productId = (searchParams.get("productId") || "").trim();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "20", 10) || 20));

  const [products, totalMovements, movements] = await Promise.all([
    prisma.product.findMany({
      where: { businessId: auth.business.id, status: { not: "ARCHIVED" } },
      include: { category: { select: { id: true, name: true, status: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.stockMovement.count({
      where: {
        businessId: auth.business.id,
        ...(productId ? { productId } : {}),
      },
    }),
    prisma.stockMovement.findMany({
      where: {
        businessId: auth.business.id,
        ...(productId ? { productId } : {}),
      },
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        actor: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  let totalUnits = new D("0.000");
  let totalValuationBase = new D("0.0000");
  const lowStockProducts = [];

  for (const p of products) {
    const q = new D(p.stockQty);
    totalUnits = totalUnits.add(q);
    if (canViewCosts) {
      totalValuationBase = totalValuationBase.add(q.mul(new D(p.averageCostBase)));
    }
    if (p.status === "ACTIVE" && q.lte(new D(p.minStock))) {
      lowStockProducts.push(serializeProduct(p, canViewCosts));
    }
  }

  return NextResponse.json({
    baseCurrency: auth.business.baseCurrency,
    summary: {
      totalActiveSkus: products.filter((p) => p.status === "ACTIVE").length,
      totalUnits: Number(roundDec(totalUnits, 3)),
      lowStockCount: lowStockProducts.length,
      ...(canViewCosts
        ? { totalValuationBase: Number(roundDec(totalValuationBase, 4)) }
        : {}),
    },
    lowStockProducts,
    movements: movements.map((m) => serializeMovement(m, canViewCosts)),
    pagination: {
      page,
      limit,
      total: totalMovements,
      totalPages: Math.max(1, Math.ceil(totalMovements / limit)),
    },
  });
}
