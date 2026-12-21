"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  FolderPlus,
  Loader2,
  Package,
  Plus,
  Search,
  Tag,
} from "lucide-react";

export interface ProductListItem {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  brand: string | null;
  unit: string;
  categoryId: string | null;
  category: { id: string; name: string; status: string } | null;
  sellingCurrency: "USD" | "KHR";
  sellingPrice: number;
  costCurrency?: "USD" | "KHR";
  purchaseCost?: number;
  averageCostBase?: number;
  inventoryValueBase?: number;
  stockQty: number;
  minStock: number;
  maxStock: number | null;
  isLowStock: boolean;
  imageUrl: string | null;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
}

export interface CategoryListItem {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
  productCount: number;
}

function fmtCurrency(amount: number, currency: "USD" | "KHR") {
  if (currency === "KHR") {
    return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount)} KHR`;
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
}

export function ProductsClient({
  businessId,
  baseCurrency,
  initialProducts,
  initialCategories,
  canManage,
  canViewCosts,
}: {
  businessId: string;
  baseCurrency: "USD" | "KHR";
  initialProducts: ProductListItem[];
  initialCategories: CategoryListItem[];
  canManage: boolean;
  canViewCosts: boolean;
}) {
  const [tab, setTab] = useState<"products" | "categories">("products");
  const [products, setProducts] = useState<ProductListItem[]>(initialProducts);
  const [categories, setCategories] = useState<CategoryListItem[]>(initialCategories);
  const [q, setQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Category creation state
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function loadProducts(opts?: {
    nextQ?: string;
    nextCat?: string;
    nextStatus?: string;
    nextLow?: boolean;
    nextPage?: number;
  }) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const qv = opts?.nextQ ?? q;
      const cv = opts?.nextCat ?? categoryFilter;
      const sv = opts?.nextStatus ?? statusFilter;
      const lv = opts?.nextLow ?? lowStockOnly;
      const pg = opts?.nextPage ?? page;
      if (qv.trim()) params.set("q", qv.trim());
      if (cv) params.set("categoryId", cv);
      if (sv) params.set("status", sv);
      if (lv) params.set("lowStock", "true");
      params.set("page", String(pg));
      params.set("limit", "20");

      const res = await fetch(`/api/business/${businessId}/products?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setProducts(data.products || []);
      setPage(data.pagination?.page || 1);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim() || busyId) return;
    setBusyId("create-cat");
    setNotice(null);
    try {
      const res = await fetch(`/api/business/${businessId}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          description: catDesc.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Failed to create category." });
        return;
      }
      setCategories((prev) => [...prev, data.category]);
      setCatName("");
      setCatDesc("");
      setNotice({ type: "success", text: `Category "${data.category.name}" created.` });
    } finally {
      setBusyId(null);
    }
  }

  async function toggleCategoryArchive(cat: CategoryListItem) {
    setBusyId(cat.id);
    setNotice(null);
    try {
      const nextStatus = cat.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
      const res = await fetch(`/api/business/${businessId}/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Failed to update category." });
        return;
      }
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? data.category : c)));
      setNotice({ type: "success", text: `Category "${cat.name}" marked ${nextStatus}.` });
    } finally {
      setBusyId(null);
    }
  }

  const lowStockCount = products.filter((p) => p.status === "ACTIVE" && p.isLowStock).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Business Workspace · Catalog
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Products &amp; Categories
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage shop SKUs, barcodes, pricing, units, and product categories.
          </p>
        </div>

        {canManage && (
          <Link
            href="/business/products/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </Link>
        )}
      </header>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Package className="h-4 w-4 text-indigo-600" />
            Visible Products
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">{products.length}</p>
        </article>
        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Tag className="h-4 w-4 text-emerald-600" />
            Categories
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {categories.filter((c) => c.status === "ACTIVE").length}
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Low Stock Alerts
          </p>
          <p className="mt-2 text-2xl font-extrabold text-amber-700">{lowStockCount}</p>
        </article>
      </section>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("products")}
          className={`border-b-2 px-4 py-2 text-xs font-bold ${
            tab === "products"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Product List ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`border-b-2 px-4 py-2 text-xs font-bold ${
            tab === "categories"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Categories ({categories.length})
        </button>
      </div>

      {tab === "products" ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadProducts({ nextPage: 1 });
            }}
            className="grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by name, SKU, barcode, or brand..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                loadProducts({ nextCat: e.target.value, nextPage: 1 });
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.status === "ARCHIVED" ? "(Archived)" : ""}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                loadProducts({ nextStatus: e.target.value, nextPage: 1 });
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>

            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => {
                  setLowStockOnly(e.target.checked);
                  loadProducts({ nextLow: e.target.checked, nextPage: 1 });
                }}
                className="h-4 w-4 accent-amber-600"
              />
              Low stock only
            </label>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU / Barcode</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Selling Price</th>
                  {canViewCosts && <th className="px-4 py-3 text-right">WAC ({baseCurrency})</th>}
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={canViewCosts ? 7 : 6} className="p-8 text-center text-slate-500">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={canViewCosts ? 7 : 6} className="p-8 text-center text-slate-500">
                      No products found. {canManage ? "Add your first product to get started." : ""}
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-950">{p.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {p.brand ? `${p.brand} · ` : ""}
                          {p.unit} · {p.status}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        <div>{p.sku || "—"}</div>
                        <div className="text-slate-400">{p.barcode || ""}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {p.category?.name || "Uncategorized"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {fmtCurrency(p.sellingPrice, p.sellingCurrency)}
                      </td>
                      {canViewCosts && (
                        <td className="px-4 py-3 text-right font-semibold text-slate-600">
                          {p.averageCostBase !== undefined
                            ? `${p.averageCostBase.toFixed(4)} ${baseCurrency}`
                            : "—"}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-bold ${
                            p.isLowStock
                              ? "bg-amber-50 text-amber-800"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {p.stockQty} {p.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/business/products/${p.id}`}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                          {canManage ? "View / Edit" : "View"}
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => loadProducts({ nextPage: page - 1 })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-slate-500">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => loadProducts({ nextPage: page + 1 })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={handleCreateCategory}
              className="grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:grid-cols-3"
            >
              <input
                required
                minLength={2}
                maxLength={100}
                placeholder="Category name (e.g. Beverages)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                maxLength={255}
                placeholder="Description (optional)"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busyId === "create-cat"}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <FolderPlus className="h-4 w-4" />
                Create Category
              </button>
            </form>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="divide-y divide-slate-100">
              {categories.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">
                  No product categories yet.
                </p>
              ) : (
                categories.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {c.name}{" "}
                        <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {c.productCount} products
                        </span>
                      </p>
                      {c.description && (
                        <p className="mt-0.5 text-slate-500">{c.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          c.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {c.status}
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => toggleCategoryArchive(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Archive className="h-3 w-3" />
                          {c.status === "ACTIVE" ? "Archive" : "Restore"}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
