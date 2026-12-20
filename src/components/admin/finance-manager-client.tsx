"use client";

import { useState } from "react";
import { Loader2, Plus, Search, Trash2 } from "lucide-react";

interface FinanceTx {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string | null;
  occurredAt: string;
  user: { id: string; name: string; email: string };
  category: { id: string; name: string } | null;
}

interface FinanceAcc {
  id: string;
  name: string;
  type: string;
  balance: number;
  currency: string;
  user: { id: string; name: string; email: string };
}

interface FinanceBud {
  id: string;
  name: string;
  amount: number;
  spent: number;
  month: number;
  year: number;
  user: { id: string; name: string; email: string };
}

interface SysCategory {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  isSystem: boolean;
  _count: { transactions: number };
}

export function FinanceManagerClient({
  initialSummary,
  initialTransactions,
  initialAccounts,
  initialBudgets,
  initialCategories,
  users,
}: {
  initialSummary: {
    totalAccounts: number;
    totalTransactions: number;
    totalBudgets: number;
    totalIncome: number;
    totalExpenses: number;
    netCashFlow: number;
  };
  initialTransactions: FinanceTx[];
  initialAccounts: FinanceAcc[];
  initialBudgets: FinanceBud[];
  initialCategories: SysCategory[];
  users: Array<{ id: string; name: string; email: string }>;
}) {
  const [tab, setTab] = useState<"transactions" | "accounts" | "budgets" | "categories">(
    "transactions"
  );
  const [summary, setSummary] = useState(initialSummary);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [accounts, setAccounts] = useState(initialAccounts);
  const [budgets, setBudgets] = useState(initialBudgets);
  const [categories, setCategories] = useState(initialCategories);

  // Filters
  const [q, setQ] = useState("");
  const [userId, setUserId] = useState("");
  const [type, setType] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(false);

  // Category CRUD
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  async function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (userId) params.set("userId", userId);
      if (type) params.set("type", type);
      if (categoryId) params.set("categoryId", categoryId);
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      const res = await fetch(`/api/admin/finance?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setSummary(data.summary);
      setTransactions(data.transactions);
      setAccounts(data.accounts);
      setBudgets(data.budgets);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setBusyId("create-cat");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catName.trim(), type: catType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Failed to create category." });
        return;
      }
      setCategories((prev) => [...prev, data.category]);
      setCatName("");
      setNotice({ type: "success", text: `Created category "${data.category.name}".` });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCategory(cat: SysCategory) {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    setBusyId(cat.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Cannot delete category." });
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      setNotice({ type: "success", text: `Deleted category "${cat.name}".` });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
          Finance Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Read-only platform financial oversight and system category management.
        </p>
      </div>

      {/* Aggregated Summary */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Total Income", `$${summary.totalIncome.toFixed(2)}`, "text-emerald-700"],
          ["Total Expenses", `$${summary.totalExpenses.toFixed(2)}`, "text-rose-700"],
          ["Net Cash Flow", `$${summary.netCashFlow.toFixed(2)}`, "text-indigo-700"],
          [
            "Records",
            `${summary.totalTransactions} tx · ${summary.totalAccounts} acc · ${summary.totalBudgets} bud`,
            "text-slate-900",
          ],
        ].map(([label, val, color]) => (
          <div key={label} className="rounded-2xl border border-slate-200/90 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {label}
            </p>
            <p className={`mt-2 text-lg font-extrabold ${color}`}>{val}</p>
          </div>
        ))}
      </section>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {[
          ["transactions", `Transactions (${transactions.length})`],
          ["accounts", `Accounts (${accounts.length})`],
          ["budgets", `Budgets (${budgets.length})`],
          ["categories", `System Categories (${categories.length})`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() =>
              setTab(id as "transactions" | "accounts" | "budgets" | "categories")
            }
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
              tab === id
                ? "border-indigo-600 text-indigo-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Filters for finance views */}
      {tab !== "categories" && (
        <form
          onSubmit={applyFilters}
          className="grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6"
        >
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search description or user..."
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          >
            <option value="">All users</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          >
            <option value="">All types</option>
            <option value="INCOME">INCOME</option>
            <option value="EXPENSE">EXPENSE</option>
          </select>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type})
              </option>
            ))}
          </select>
          <div className="flex gap-1.5">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
            />
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Apply
          </button>
        </form>
      )}

      {/* TAB: TRANSACTIONS (Read-Only) */}
      {tab === "transactions" && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                <th className="px-5 py-3">Owner</th>
                <th className="px-4 py-3">Description &amp; Category</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-5 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900">{t.user.name}</p>
                    <p className="text-slate-500">{t.user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800">
                      {t.description || "Transaction"}
                    </p>
                    <p className="text-slate-500">
                      {t.category?.name || "Uncategorized"} · {t.type}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {new Date(t.occurredAt).toLocaleDateString()}
                  </td>
                  <td
                    className={`px-5 py-3 text-right font-bold ${
                      t.type === "INCOME" ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {t.type === "INCOME" ? "+" : "−"}${t.amount.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: ACCOUNTS (Read-Only) */}
      {tab === "accounts" && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                <th className="px-5 py-3">Owner</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-5 py-3 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900">{a.user.name}</p>
                    <p className="text-slate-500">{a.user.email}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{a.name}</td>
                  <td className="px-4 py-3 text-slate-500">{a.type}</td>
                  <td className="px-5 py-3 text-right font-bold text-slate-900">
                    {a.balance.toFixed(2)} {a.currency}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: BUDGETS (Read-Only) */}
      {tab === "budgets" && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
                <th className="px-5 py-3">Owner</th>
                <th className="px-4 py-3">Budget</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-5 py-3 text-right">Limit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {budgets.map((b) => (
                <tr key={b.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900">{b.user.name}</p>
                    <p className="text-slate-500">{b.user.email}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{b.name}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {b.month}/{b.year}
                  </td>
                  <td className="px-5 py-3 text-right font-bold text-slate-900">
                    ${b.amount.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: SYSTEM CATEGORIES CRUD */}
      {tab === "categories" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateCategory}
            className="h-fit space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-4"
          >
            <h2 className="font-bold text-slate-950">Add System Category</h2>
            <input
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <select
              value={catType}
              onChange={(e) => setCatType(e.target.value as "EXPENSE" | "INCOME")}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            >
              <option value="EXPENSE">EXPENSE</option>
              <option value="INCOME">INCOME</option>
            </select>
            <button
              type="submit"
              disabled={busyId === "create-cat"}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> Create Category
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:col-span-8">
            <div className="divide-y divide-slate-100">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between px-5 py-3.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{c.name}</span>
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.type === "INCOME"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {c.type}
                    </span>
                    <span className="ml-2 text-slate-400">
                      {c._count.transactions} tx
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleDeleteCategory(c)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
