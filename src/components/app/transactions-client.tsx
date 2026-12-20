"use client";

import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

export interface TxItem {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string | null;
  occurredAt: string;
  category: { id: string; name: string; type: "INCOME" | "EXPENSE" } | null;
}

export interface CategoryOption {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
}

export function TransactionsClient({
  initialItems,
  categories,
  currency,
}: {
  initialItems: TxItem[];
  categories: CategoryOption[];
  currency: string;
}) {
  const [items, setItems] = useState<TxItem[]>(initialItems);
  const [type, setType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"ALL" | "INCOME" | "EXPENSE">(
    "ALL"
  );
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const money = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);

  // Automatically filter category dropdown to match selected Income/Expense type
  const matchingCategories = categories.filter((c) => c.type === type);

  const filteredItems = items.filter((item) => {
    if (filterType !== "ALL" && item.type !== filterType) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        (item.description || "").toLowerCase().includes(q) ||
        (item.category?.name || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          amount: Number(amount),
          categoryId: categoryId || undefined,
          description: description.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add transaction.");
        return;
      }
      setItems((prev) => [data.transaction, ...prev]);
      setAmount("");
      setDescription("");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
          Cash Flow Ledger
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
          Transactions
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Categories automatically adapt to Income or Expense as you log entries.
        </p>
      </div>

      {/* Add Transaction Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
      >
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-5">
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as "EXPENSE" | "INCOME");
              setCategoryId("");
            }}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-medium outline-none focus:border-indigo-500 focus:bg-white"
          >
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>

          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          >
            <option value="">Category ({type.toLowerCase()})</option>
            {matchingCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 p-3 text-sm font-semibold text-white shadow-xs transition-all hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add
          </button>
        </div>
      </form>

      {/* Filter + History */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <h2 className="font-bold text-slate-900">
            Transaction History ({filteredItems.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
            {(["ALL", "INCOME", "EXPENSE"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filterType === t
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t === "ALL" ? "All" : t === "INCOME" ? "Income" : "Expenses"}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No matching transactions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredItems.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-4 px-5 py-4 text-sm transition-colors hover:bg-slate-50/70"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      t.type === "INCOME"
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {t.type === "INCOME" ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownRight className="h-4 w-4" />
                    )}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">
                      {t.description || t.category?.name || "Transaction"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {t.category?.name || "Uncategorized"} ·{" "}
                      {new Date(t.occurredAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span
                    className={`font-bold ${
                      t.type === "INCOME"
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {t.type === "INCOME" ? "+" : "−"}
                    {money(t.amount)}
                  </span>
                  <button
                    type="button"
                    aria-label="Delete transaction"
                    disabled={busyId === t.id}
                    onClick={() => handleDelete(t.id)}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                  >
                    {busyId === t.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
