import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveBusinessContext } from "@/lib/business-page-context";
import { serializeProduct } from "@/lib/business-inventory";
import { ProductsClient } from "@/components/business/products-client";

export default async function BusinessProductsPage() {
  const ctx = await getActiveBusinessContext();
  if (!ctx.ok) {
    if (ctx.reason === "UNAUTHENTICATED") redirect("/login");
    redirect("/business");
  }

  const canManage = ctx.permissions.includes("products:manage");
  const canViewCosts = ctx.permissions.includes("products:view_costs");

  let migrationPending = false;
  let initialProducts: ReturnType<typeof serializeProduct>[] = [];
  let initialCategories: Array<{
    id: string;
    name: string;
    description: string | null;
    status: "ACTIVE" | "ARCHIVED";
    productCount: number;
  }> = [];

  try {
    const [rawProducts, rawCategories] = await Promise.all([
      prisma.product.findMany({
        where: { businessId: ctx.business.id, status: "ACTIVE" },
        include: { category: { select: { id: true, name: true, status: true } } },
        orderBy: { name: "asc" },
        take: 20,
      }),
      prisma.productCategory.findMany({
        where: { businessId: ctx.business.id },
        include: { _count: { select: { products: true } } },
        orderBy: [{ status: "asc" }, { name: "asc" }],
      }),
    ]);

    initialProducts = rawProducts.map((p) => serializeProduct(p, canViewCosts));
    initialCategories = rawCategories.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      status: c.status,
      productCount: c._count.products,
    }));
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
          after review to enable Products &amp; Inventory.
        </p>
      </div>
    );
  }

  return (
    <ProductsClient
      businessId={ctx.business.id}
      baseCurrency={ctx.business.baseCurrency}
      initialProducts={initialProducts}
      initialCategories={initialCategories}
      canManage={canManage}
      canViewCosts={canViewCosts}
    />
  );
}
