import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActiveBusinessContext } from "@/lib/business-page-context";
import {
  roundDec,
  serializeMovement,
  serializeProduct,
} from "@/lib/business-inventory";
import { resolveInventoryTab } from "@/lib/business-inventory-ui";
import { InventoryClient } from "@/components/business/inventory-client";

const D = Prisma.Decimal;

export default async function BusinessInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getActiveBusinessContext();
  if (!ctx.ok) {
    if (ctx.reason === "UNAUTHENTICATED") redirect("/login");
    redirect("/business");
  }

  if (!ctx.permissions.includes("inventory:view")) {
    redirect("/business");
  }

  const canAdjust = ctx.permissions.includes("inventory:adjust");
  const canViewCosts = ctx.permissions.includes("products:view_costs");

  let migrationPending = false;
  let initialSummary: {
    totalActiveSkus: number;
    totalUnits: number;
    lowStockCount: number;
    totalValuationBase?: number;
  } = { totalActiveSkus: 0, totalUnits: 0, lowStockCount: 0 };
  let serializedProducts: ReturnType<typeof serializeProduct>[] = [];
  let lowStockProducts: ReturnType<typeof serializeProduct>[] = [];
  let serializedMovements: ReturnType<typeof serializeMovement>[] = [];

  try {
    const [products, movements] = await Promise.all([
      prisma.product.findMany({
        where: { businessId: ctx.business.id, status: { not: "ARCHIVED" } },
        include: { category: { select: { id: true, name: true, status: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.stockMovement.findMany({
        where: { businessId: ctx.business.id },
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true } },
          actor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
    ]);

    const totalUnits = products.reduce(
      (sum, p) => sum.add(new D(p.stockQty)),
      new D("0.000")
    );
    const totalValuationBase = canViewCosts
      ? products.reduce(
          (sum, p) => sum.add(new D(p.stockQty).mul(new D(p.averageCostBase))),
          new D("0.0000")
        )
      : new D("0.0000");

    serializedProducts = products.map((p) => serializeProduct(p, canViewCosts));
    lowStockProducts = serializedProducts.filter(
      (p) => p.status === "ACTIVE" && p.isLowStock
    );
    serializedMovements = movements.map((m) =>
      serializeMovement(m, canViewCosts)
    );
    initialSummary = {
      totalActiveSkus: products.filter((p) => p.status === "ACTIVE").length,
      totalUnits: Number(roundDec(totalUnits, 3)),
      lowStockCount: lowStockProducts.length,
      ...(canViewCosts
        ? { totalValuationBase: Number(roundDec(totalValuationBase, 4)) }
        : {}),
    };
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "P2021") {
      migrationPending = true;
    } else {
      throw err;
    }
  }

  if (migrationPending) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        <h1 className="text-lg font-bold">Phase 2 Migration Pending</h1>
        <p className="mt-2">
          Apply migration{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
            20261221050000_add_business_products_inventory_phase2
          </code>{" "}
          after review to enable Inventory &amp; Stock Movements.
        </p>
      </div>
    );
  }

  return (
    <InventoryClient
      businessId={ctx.business.id}
      baseCurrency={ctx.business.baseCurrency}
      defaultExchangeRate={Number(ctx.business.defaultExchangeRate)}
      initialSummary={initialSummary}
      initialProducts={serializedProducts}
      initialLowStock={lowStockProducts}
      initialMovements={serializedMovements}
      canAdjust={canAdjust}
      canViewCosts={canViewCosts}
      initialTab={resolveInventoryTab(sp.tab)}
    />
  );
}
