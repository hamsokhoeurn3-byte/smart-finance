"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Loader2, Save, Upload } from "lucide-react";

const UNIT_OPTIONS = [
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

export interface ProductFormInitial {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  description: string | null;
  brand: string | null;
  categoryId: string | null;
  unit: string;
  costCurrency?: "USD" | "KHR";
  purchaseCost?: number;
  sellingCurrency: "USD" | "KHR";
  sellingPrice: number;
  stockQty: number;
  minStock: number;
  maxStock: number | null;
  imageUrl: string | null;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
}

export function ProductFormClient({
  businessId,
  baseCurrency,
  categories,
  mode,
  initial,
  canManage,
}: {
  businessId: string;
  baseCurrency: "USD" | "KHR";
  categories: Array<{ id: string; name: string; status: string }>;
  mode: "create" | "edit";
  initial?: ProductFormInitial;
  canManage: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name || "");
  const [sku, setSku] = useState(initial?.sku || "");
  const [barcode, setBarcode] = useState(initial?.barcode || "");
  const [brand, setBrand] = useState(initial?.brand || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId || "");
  const [unit, setUnit] = useState(initial?.unit || "PIECE");
  const [costCurrency, setCostCurrency] = useState<"USD" | "KHR">(
    initial?.costCurrency || baseCurrency
  );
  const [purchaseCost, setPurchaseCost] = useState(
    String(initial?.purchaseCost ?? 0)
  );
  const [sellingCurrency, setSellingCurrency] = useState<"USD" | "KHR">(
    initial?.sellingCurrency || baseCurrency
  );
  const [sellingPrice, setSellingPrice] = useState(
    String(initial?.sellingPrice ?? 0)
  );
  const [initialStock, setInitialStock] = useState("0");
  const [minStock, setMinStock] = useState(String(initial?.minStock ?? 0));
  const [maxStock, setMaxStock] = useState(
    initial?.maxStock !== null && initial?.maxStock !== undefined
      ? String(initial.maxStock)
      : ""
  );
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE" | "ARCHIVED">(
    initial?.status || "ACTIVE"
  );
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl || "");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setNotice(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/business/${businessId}/products/upload`, {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Image upload failed." });
        return;
      }
      setImageUrl(data.imageUrl);
      setNotice({ type: "success", text: "Product image uploaded." });
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage || submitting) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const endpoint =
        mode === "create"
          ? `/api/business/${businessId}/products`
          : `/api/business/${businessId}/products/${initial!.id}`;
      const payload: Record<string, unknown> = {
        name: name.trim(),
        sku: sku.trim() || null,
        barcode: barcode.trim() || null,
        brand: brand.trim() || null,
        description: description.trim() || null,
        categoryId: categoryId || null,
        unit,
        costCurrency,
        purchaseCost: Number(purchaseCost),
        sellingCurrency,
        sellingPrice: Number(sellingPrice),
        minStock: Number(minStock),
        maxStock: maxStock.trim() === "" ? null : Number(maxStock),
        imageUrl: imageUrl.trim() || null,
      };
      if (mode === "create") {
        payload.initialStock = Number(initialStock);
      } else {
        payload.status = status;
      }

      const res = await fetch(endpoint, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Failed to save product." });
        return;
      }
      if (mode === "create") {
        router.push(`/business/products/${data.product.id}`);
        router.refresh();
      } else {
        setNotice({ type: "success", text: "Product updated successfully." });
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/business/products"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>
      </div>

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

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs text-xs"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700">
              Product Name *
            </label>
            <input
              required
              disabled={!canManage}
              minLength={2}
              maxLength={150}
              placeholder="e.g. Angkor Jasmine Rice 5kg"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700">SKU</label>
            <input
              disabled={!canManage}
              maxLength={64}
              placeholder="e.g. RICE-5KG-01"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700">Barcode</label>
            <input
              disabled={!canManage}
              maxLength={64}
              placeholder="e.g. 8840001234567"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700">Category</label>
            <select
              disabled={!canManage}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 disabled:bg-slate-50"
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option
                  key={c.id}
                  value={c.id}
                  disabled={c.status === "ARCHIVED" && c.id !== initial?.categoryId}
                >
                  {c.name} {c.status === "ARCHIVED" ? "(Archived)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700">Brand</label>
            <input
              disabled={!canManage}
              maxLength={100}
              placeholder="e.g. Angkor"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700">Unit</label>
            <select
              disabled={!canManage}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 disabled:bg-slate-50"
            >
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          {mode === "edit" && (
            <div>
              <label className="block font-semibold text-slate-700">Status</label>
              <select
                disabled={!canManage}
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "ACTIVE" | "INACTIVE" | "ARCHIVED")
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 disabled:bg-slate-50"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="ARCHIVED">ARCHIVED (requires 0 stock)</option>
              </select>
            </div>
          )}
        </div>

        {/* Pricing & Cost */}
        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {canManage && (
            <>
              <div>
                <label className="block font-semibold text-slate-700">
                  Cost Currency
                </label>
                <select
                  value={costCurrency}
                  onChange={(e) =>
                    setCostCurrency(e.target.value as "USD" | "KHR")
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="USD">USD</option>
                  <option value="KHR">KHR</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  Purchase Cost
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={purchaseCost}
                  onChange={(e) => setPurchaseCost(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </>
          )}

          <div>
            <label className="block font-semibold text-slate-700">
              Selling Currency
            </label>
            <select
              disabled={!canManage}
              value={sellingCurrency}
              onChange={(e) =>
                setSellingCurrency(e.target.value as "USD" | "KHR")
              }
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 disabled:bg-slate-50"
            >
              <option value="USD">USD</option>
              <option value="KHR">KHR</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700">
              Selling Price
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              disabled={!canManage}
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-50"
            />
          </div>
        </div>

        {/* Stock Thresholds */}
        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          {mode === "create" ? (
            <div>
              <label className="block font-semibold text-slate-700">
                Initial Stock
              </label>
              <input
                type="number"
                min={0}
                step="0.001"
                value={initialStock}
                onChange={(e) => setInitialStock(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          ) : (
            <div>
              <label className="block font-semibold text-slate-700">
                Current Stock (Ledger-Controlled)
              </label>
              <input
                disabled
                value={`${initial?.stockQty ?? 0} ${unit}`}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-bold text-slate-700"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700">
              Minimum Stock Alert
            </label>
            <input
              type="number"
              min={0}
              step="0.001"
              disabled={!canManage}
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700">
              Maximum Stock (optional)
            </label>
            <input
              type="number"
              min={0}
              step="0.001"
              disabled={!canManage}
              placeholder="No limit"
              value={maxStock}
              onChange={(e) => setMaxStock(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-50"
            />
          </div>
        </div>

        {/* Description & Image */}
        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <label className="block font-semibold text-slate-700">
              Description
            </label>
            <textarea
              rows={2}
              disabled={!canManage}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-50"
            />
          </div>

          {canManage && (
            <div>
              <label className="block font-semibold text-slate-700">
                Product Image (JPG, PNG, WebP · max 5 MB)
              </label>
              <div className="mt-1 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  Upload
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                {imageUrl && (
                  <span className="truncate text-[11px] text-emerald-700">
                    {imageUrl}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {canManage && (
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {mode === "create" ? "Create Product" : "Save Changes"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
