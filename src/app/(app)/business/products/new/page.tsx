import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveBusinessContext } from "@/lib/business-page-context";
import { ProductFormClient } from "@/components/business/product-form-client";

export default async function NewBusinessProductPage() {
  const ctx = await getActiveBusinessContext();
  if (!ctx.ok) {
    if (ctx.reason === "UNAUTHENTICATED") redirect("/login");
    redirect("/business");
  }

  if (!ctx.permissions.includes("products:manage")) {
    redirect("/business/products");
  }

  let categories: Array<{ id: string; name: string; status: string }> = [];
  try {
    categories = await prisma.productCategory.findMany({
      where: { businessId: ctx.business.id, status: "ACTIVE" },
      select: { id: true, name: true, status: true },
      orderBy: { name: "asc" },
    });
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "P2021") {
      redirect("/business/products");
    }
    throw err;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
          Business Workspace · Catalog
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
          Create New Product
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Add a product with optional initial stock (atomically recorded in the
          inventory ledger).
        </p>
      </div>

      <ProductFormClient
        businessId={ctx.business.id}
        baseCurrency={ctx.business.baseCurrency}
        categories={categories}
        mode="create"
        canManage
      />
    </div>
  );
}
