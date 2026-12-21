"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Coins,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  fetchInventoryRefresh,
  getInventoryTabUrl,
  getLowStockEmptyState,
  resolveInventoryTab,
  type InventoryTab,
} from "@/lib/business-inventory-ui";

export interface InventoryProductOption {
  id: string;
  name: string;
  sku: string | null;
  unit: string;
  stockQty: number;
  minStock: number;
  maxStock: number | null;
  isLowStock: boolean;
  averageCostBase?: number;
  inventoryValueBase?: number;
}

export interface InventoryMovementItem {
  id: string;
  productId: string;
  product: { id: string; name: string; sku: string | null; unit: string } | null;
  locationCode: string;
  movementType: string;
  quantity: number;
  quantityDelta: number;
  previousQty: number;
  newQty: number;
  originalCurrency?: "USD" | "KHR";
  unitCostOriginal?: number;
  unitCostBase?: number;
  totalCostBase?: number;
  newAvgCostBase?: number;
  reason: string;
  actor: { id: string; name: string; email: string } | null;
  createdAt: string;
}

export function InventoryClient({
  businessId,
  baseCurrency,
  defaultExchangeRate,
  initialSummary,
  initialProducts,
  initialLowStock,
  initialMovements,
  canAdjust,
  canViewCosts,
  initialTab,
}: {
  businessId: string;
  baseCurrency: "USD" | "KHR";
  defaultExchangeRate: number;
  initialSummary: {
    totalActiveSkus: number;
    totalUnits: number;
    lowStockCount: number;
    totalValuationBase?: number;
  };
  initialProducts: InventoryProductOption[];
  initialLowStock: InventoryProductOption[];
  initialMovements: InventoryMovementItem[];
  canAdjust: boolean;
  canViewCosts: boolean;
  initialTab: InventoryTab;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTabParam = searchParams.get("tab");
  const tab: InventoryTab = searchParams
    ? resolveInventoryTab(urlTabParam)
    : initialTab;

  const [summary, setSummary] = useState(initialSummary);
  const [products, setProducts] = useState(initialProducts);
  const [lowStock, setLowStock] = useState(initialLowStock);
  const [movements, setMovements] = useState(initialMovements);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  function handleTabChange(nextTab: InventoryTab) {
    router.replace(getInventoryTabUrl(nextTab), { scroll: false });
  }

  // Stock adjustment form
  const [productId, setProductId] = useState(initialProducts[0]?.id || "");
  const [movementType, setMovementType] = useState<
    "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT" | "RETURN_IN"
  >("STOCK_IN");
  const [quantity, setQuantity] = useState("1");
  const [originalCurrency, setOriginalCurrency] = useState<"USD" | "KHR">(
    baseCurrency
  );
  const [unitCostOriginal, setUnitCostOriginal] = useState("");
  const [exchangeRateUsed, setExchangeRateUsed] = useState(
    String(defaultExchangeRate)
  );
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [reconcileResult, setReconcileResult] = useState<{
    status: string;
    checkedProducts: number;
    mismatchCount: number;
  } | null>(null);

  const isInbound =
    movementType === "STOCK_IN" ||
    movementType === "ADJUSTMENT_IN" ||
    movementType === "RETURN_IN";

  async function refreshInventory(): Promise<boolean> {
    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const result = await fetchInventoryRefresh(businessId);
      if (!result.ok) {
        setRefreshError(result.error);
        return false;
      }
      if (result.summary) setSummary(result.summary);
      setLowStock(result.lowStockProducts as InventoryProductOption[]);
      setMovements(result.movements as InventoryMovementItem[]);
      return true;
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handlePostMovement(e: React.FormEvent) {
    e.preventDefault();
    if (!productId || !reason.trim() || busy) return;
    setBusy("post");
    setNotice(null);
    try {
      const payload: Record<string, unknown> = {
        productId,
        movementType,
        quantity: Number(quantity),
        reason: reason.trim(),
        idempotencyKey: `ui-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      };
      if (isInbound && canViewCosts && unitCostOriginal.trim() !== "") {
        payload.originalCurrency = originalCurrency;
        payload.unitCostOriginal = Number(unitCostOriginal);
        payload.exchangeRateUsed = Number(exchangeRateUsed);
      }

      const res = await fetch(`/api/business/${businessId}/inventory/movements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Failed to post stock movement." });
        return;
      }

      setProducts((prev) =>
        prev.map((p) =>
          p.id === data.product.id
            ? {
                ...p,
                stockQty: data.product.stockQty,
                isLowStock: data.product.isLowStock,
                averageCostBase: data.product.averageCostBase,
              }
            : p
        )
      );
      setReason("");
      setUnitCostOriginal("");
      await refreshInventory();
      setNotice({
        type: "success",
        text: `Posted ${movementType} (${quantity}) on "${data.product.name}". New stock: ${data.product.stockQty} ${data.product.unit}.`,
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleReconcile() {
    setBusy("reconcile");
    setNotice(null);
    try {
      const res = await fetch(`/api/business/${businessId}/inventory/reconcile`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Reconciliation failed." });
        return;
      }
      setReconcileResult({
        status: data.status,
        checkedProducts: data.checkedProducts,
        mismatchCount: data.mismatchCount,
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Business Workspace · Inventory Ledger
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Inventory &amp; Stock Movements
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Append-only stock ledger with Weighted Average Cost (WAC) valuation
            and non-negative stock protection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void refreshInventory()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-60"
          >
            {isRefreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </button>

          <button
            type="button"
            disabled={busy === "reconcile"}
            onClick={handleReconcile}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-60"
          >
            {busy === "reconcile" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            Reconcile Ledger
          </button>
        </div>
      </header>

      {refreshError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {refreshError}
          </span>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void refreshInventory()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
          >
            Retry
          </button>
        </div>
      )}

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

      {reconcileResult && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            reconcileResult.mismatchCount === 0
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Reconciliation {reconcileResult.status}: checked{" "}
            {reconcileResult.checkedProducts} products,{" "}
            {reconcileResult.mismatchCount} mismatches.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active SKUs
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {summary.totalActiveSkus}
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Boxes className="h-3.5 w-3.5 text-indigo-600" />
            Total Units in Stock
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {summary.totalUnits}
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            Low-Stock Products
          </p>
          <p className="mt-2 text-2xl font-extrabold text-amber-700">
            {summary.lowStockCount}
          </p>
        </article>
        {canViewCosts && (
          <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Coins className="h-3.5 w-3.5 text-emerald-600" />
              WAC Valuation ({baseCurrency})
            </p>
            <p className="mt-2 text-2xl font-extrabold text-emerald-700">
              {(summary.totalValuationBase ?? 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 4,
              })}{" "}
              {baseCurrency}
            </p>
          </article>
        )}
      </section>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "overview"}
          onClick={() => handleTabChange("overview")}
          className={`border-b-2 px-4 py-2 text-xs font-bold ${
            tab === "overview"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Stock Adjustments &amp; History
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "low-stock"}
          onClick={() => handleTabChange("low-stock")}
          className={`border-b-2 px-4 py-2 text-xs font-bold ${
            tab === "low-stock"
              ? "border-amber-600 text-amber-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Low-Stock Report ({lowStock.length})
        </button>
      </div>

      {tab === "low-stock" ? (
        <section className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          {isRefreshing && (
            <div
              role="status"
              className="flex items-center gap-2 border-b border-amber-100 bg-amber-50/40 px-4 py-2 text-xs font-medium text-amber-800"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Updating low-stock products...
            </div>
          )}
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-amber-50/70 text-[11px] font-bold uppercase tracking-wider text-amber-900">
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3 text-right">Current Stock</th>
                <th className="px-4 py-3 text-right">Min Stock</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lowStock.length === 0 ? (
                (() => {
                  const emptyState = getLowStockEmptyState(
                    summary.totalActiveSkus
                  );
                  return (
                    <tr>
                      <td colSpan={5} className="p-8 text-center">
                        <p className="font-semibold text-slate-800">
                          {emptyState.title}
                        </p>
                        <p className="mt-1 text-slate-500">
                          {emptyState.description}
                        </p>
                        {emptyState.showCreateProductLink && (
                          <Link
                            href="/business/products/new"
                            className="mt-3 inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            Add Product
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })()
              ) : (
                lowStock.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">{p.name}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{p.sku || "—"}</td>
                    <td className="px-4 py-3 text-right font-bold text-rose-700">
                      {p.stockQty} {p.unit}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {p.minStock} {p.unit}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/business/products/${p.id}`}
                        className="text-indigo-600 font-semibold hover:underline"
                      >
                        View Product
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Stock Adjustment Form */}
          {canAdjust && (
            <form
              onSubmit={handlePostMovement}
              className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs text-xs"
            >
              <h2 className="text-base font-bold text-slate-950">
                Record Stock Movement
              </h2>

              {products.length === 0 ? (
                <p className="text-slate-500">
                  Create a product first before recording stock movements.
                </p>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="lg:col-span-2">
                      <label className="block font-semibold text-slate-700">
                        Product
                      </label>
                      <select
                        required
                        value={productId}
                        onChange={(e) => setProductId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (Stock: {p.stockQty} {p.unit})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700">
                        Movement Type
                      </label>
                      <select
                        value={movementType}
                        onChange={(e) =>
                          setMovementType(
                            e.target.value as typeof movementType
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                      >
                        <option value="STOCK_IN">Stock In (+)</option>
                        <option value="STOCK_OUT">Stock Out (−)</option>
                        <option value="ADJUSTMENT_IN">Adjustment In (+)</option>
                        <option value="ADJUSTMENT_OUT">Adjustment Out (−)</option>
                        <option value="RETURN_IN">Customer Return (+)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700">
                        Quantity
                      </label>
                      <input
                        type="number"
                        required
                        min={0.001}
                        step="0.001"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                      />
                    </div>
                  </div>

                  {isInbound && canViewCosts && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block font-semibold text-slate-700">
                          Unit Cost Currency
                        </label>
                        <select
                          value={originalCurrency}
                          onChange={(e) =>
                            setOriginalCurrency(e.target.value as "USD" | "KHR")
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                        >
                          <option value="USD">USD</option>
                          <option value="KHR">KHR</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700">
                          Unit Cost (optional — updates WAC)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.0001"
                          placeholder="Leave blank to keep current WAC"
                          value={unitCostOriginal}
                          onChange={(e) => setUnitCostOriginal(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700">
                          Exchange Rate (KHR / 1 USD)
                        </label>
                        <input
                          type="number"
                          min={100}
                          max={50000}
                          value={exchangeRateUsed}
                          onChange={(e) => setExchangeRateUsed(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[220px]">
                      <label className="block font-semibold text-slate-700">
                        Reason *
                      </label>
                      <input
                        required
                        minLength={2}
                        maxLength={255}
                        placeholder="e.g. Restock from distributor / Damaged bottles write-off"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy === "post"}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {busy === "post" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Post Movement
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {/* Movement History Table */}
          <section className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Delta</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  {canViewCosts && (
                    <th className="px-4 py-3 text-right">New WAC ({baseCurrency})</th>
                  )}
                  <th className="px-4 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={canViewCosts ? 7 : 6} className="p-8 text-center text-slate-500">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(m.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {m.product?.name || m.productId}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            m.quantityDelta > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {m.quantityDelta > 0 ? (
                            <ArrowDownLeft className="h-3 w-3" />
                          ) : (
                            <ArrowUpRight className="h-3 w-3" />
                          )}
                          {m.movementType}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          m.quantityDelta > 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {m.quantityDelta > 0 ? "+" : ""}
                        {m.quantityDelta}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {m.previousQty} → <strong>{m.newQty}</strong>
                      </td>
                      {canViewCosts && (
                        <td className="px-4 py-3 text-right font-mono text-slate-600">
                          {m.newAvgCostBase !== undefined
                            ? m.newAvgCostBase.toFixed(4)
                            : "—"}
                        </td>
                      )}
                      <td className="px-4 py-3 text-slate-600">{m.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
}
