"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";

export interface BudgetItem {
  id: string;
  name: string;
  amount: number;
  spent: number;
  month: number;
  year: number;
}

export function BudgetsClient({
  initialBudgets,
  currency,
}: {
  initialBudgets: BudgetItem[];
  currency: string;
}) {
  const [budgets, setBudgets] = useState<BudgetItem[]>(initialBudgets);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const money = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          amount: Number(amount),
          month: Number(month),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create budget.");
        return;
      }
      setBudgets((prev) => [data.budget, ...prev]);
      setName("");
      setAmount("");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/budgets/${id}`, { method: "DELETE" });
      if (res.ok) {
        setBudgets((prev) => prev.filter((b) => b.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
          Spending Plans
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
          Budgets
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Monthly spending is calculated automatically from your completed
          expenses.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
      >
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-4">
          <input
            required
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Budget name (e.g. Food)"
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Monthly limit"
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {new Date(2000, i).toLocaleString("en", { month: "long" })}
              </option>
            ))}
          </select>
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
            Create budget
          </button>
        </div>
      </form>

      {budgets.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No budgets created yet. Add your first monthly plan above.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {budgets.map((b) => {
            const pct =
              b.amount > 0 ? Math.min(100, Math.round((b.spent / b.amount) * 100)) : 0;
            const over = b.spent > b.amount;
            const warning = !over && pct >= 80;
            const monthName = new Date(b.year, b.month - 1).toLocaleString(
              "en",
              { month: "long", year: "numeric" }
            );

            return (
              <article
                key={b.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-950">
                      {b.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">{monthName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        over
                          ? "bg-rose-50 text-rose-700"
                          : warning
                            ? "bg-amber-50 text-amber-700"
                            : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {over ? "Over budget" : warning ? "Near limit" : "On track"}
                    </span>
                    <button
                      type="button"
                      aria-label="Delete budget"
                      disabled={busyId === b.id}
                      onClick={() => handleDelete(b.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      {busyId === b.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <p className="mt-4 text-xl font-extrabold text-slate-950">
                  {money(b.spent)}{" "}
                  <span className="text-sm font-medium text-slate-400">
                    / {money(b.amount)}
                  </span>
                </p>

                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      over
                        ? "bg-rose-500"
                        : warning
                          ? "bg-amber-500"
                          : "bg-indigo-600"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {pct}% used ·{" "}
                  {over
                    ? `${money(b.spent - b.amount)} over limit`
                    : `${money(b.amount - b.spent)} remaining`}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
