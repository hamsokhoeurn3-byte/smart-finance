import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveBusinessContext } from "@/lib/business-page-context";
import { serializeMovement, serializeProduct } from "@/lib/business-inventory";
import { ProductFormClient } from "@/components/business/product-form-client";

export default async function BusinessProductDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  const ctx = await getActiveBusinessContext();
  if (!ctx.ok) {
    if (ctx.reason === "UNAUTHENTICATED") redirect("/login");
    redirect("/business");
  }

  const canManage = ctx.permissions.includes("products:manage");
  const canViewCosts = ctx.permissions.includes("products:view_costs");
  const canViewInventory = ctx.permissions.includes("inventory:view");

  const [product, categories, movements] = await Promise.all([
    prisma.product.findFirst({
      where: { id: productId, businessId: ctx.business.id },
      include: { category: { select: { id: true, name: true, status: true } } },
    }),
    prisma.productCategory.findMany({
      where: { businessId: ctx.business.id },
      select: { id: true, name: true, status: true },
      orderBy: { name: "asc" },
    }),
    canViewInventory
      ? prisma.stockMovement.findMany({
          where: { businessId: ctx.business.id, productId },
          include: { actor: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: "desc" },
          take: 15,
        })
      : Promise.resolve([]),
  ]);

  if (!product) notFound();

  const serialized = serializeProduct(product, canViewCosts);
  const serializedMovements = movements.map((m) =>
    serializeMovement(m, canViewCosts)
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
          Product Details · {serialized.status}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
          {serialized.name}
        </h1>
        {canViewCosts && "averageCostBase" in serialized && (
          <p className="mt-1 text-xs text-slate-500">
            Weighted Average Cost (WAC):{" "}
            <strong className="text-slate-900">
              {serialized.averageCostBase.toFixed(4)} {ctx.business.baseCurrency}
            </strong>{" "}
            · Valuation:{" "}
            <strong className="text-emerald-700">
              {serialized.inventoryValueBase.toFixed(4)}{" "}
              {ctx.business.baseCurrency}
            </strong>
          </p>
        )}
      </div>

      <ProductFormClient
        businessId={ctx.business.id}
        baseCurrency={ctx.business.baseCurrency}
        categories={categories}
        mode="edit"
        initial={serialized}
        canManage={canManage}
      />

      {canViewInventory && (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-950">
            Recent Stock Movements ({serializedMovements.length})
          </h2>
          {serializedMovements.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No stock movements recorded for this product yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3 text-right">Delta</th>
                    <th className="py-2 pr-3 text-right">Stock</th>
                    <th className="py-2">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {serializedMovements.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-3 text-slate-500">
                        {new Date(m.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800">
                        {m.movementType}
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right font-bold ${
                          m.quantityDelta > 0
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {m.quantityDelta > 0 ? "+" : ""}
                        {m.quantityDelta}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-600">
                        {m.previousQty} → <strong>{m.newQty}</strong>
                      </td>
                      <td className="py-2.5 text-slate-600">{m.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
