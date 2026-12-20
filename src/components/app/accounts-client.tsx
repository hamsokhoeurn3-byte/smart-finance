"use client";

import { useState } from "react";
import {
  Banknote,
  Building2,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";

export interface AccountItem {
  id: string;
  name: string;
  type: string;
  balance: number;
  currency: string;
}

export function AccountsClient({
  initialAccounts,
  currency,
}: {
  initialAccounts: AccountItem[];
  currency: string;
}) {
  const [accounts, setAccounts] = useState<AccountItem[]>(initialAccounts);
  const [name, setName] = useState("");
  const [type, setType] = useState<"CASH" | "BANK" | "WALLET">("CASH");
  const [balance, setBalance] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBalance, setEditBalance] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const money = (n: number, curr = currency) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: curr }).format(
      n
    );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          balance: balance ? Number(balance) : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add account.");
        return;
      }
      setAccounts((prev) => [data.account, ...prev]);
      setName("");
      setBalance("");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveBalance(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/accounts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ balance: Number(editBalance) }),
      });
      const data = await res.json();
      if (res.ok) {
        setAccounts((prev) =>
          prev.map((a) => (a.id === id ? data.account : a))
        );
        setEditingId(null);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/accounts/${id}`, { method: "DELETE" });
      if (res.ok) {
        setAccounts((prev) => prev.filter((a) => a.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  const getIcon = (t: string) => {
    if (t === "BANK") return Building2;
    if (t === "WALLET") return Wallet;
    return Banknote;
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Balances
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Accounts
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage cash, bank, and digital wallet accounts with live balance
            totals.
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/70 px-5 py-3 text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
            Combined Balance
          </p>
          <p className="mt-0.5 text-2xl font-extrabold text-slate-950">
            {money(totalBalance)}
          </p>
        </div>
      </div>

      {/* Add Account Form */}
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
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Account name (e.g. Main Checking)"
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value as "CASH" | "BANK" | "WALLET")
            }
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          >
            <option value="CASH">Cash</option>
            <option value="BANK">Bank</option>
            <option value="WALLET">Digital wallet</option>
          </select>
          <input
            type="number"
            step="0.01"
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            placeholder="Starting balance (optional)"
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
            Add account
          </button>
        </div>
      </form>

      {accounts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No accounts yet. Add one above.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((a) => {
            const Icon = getIcon(a.type);
            const isEditing = editingId === a.id;
            return (
              <article
                key={a.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-bold text-slate-950">{a.name}</p>
                      <p className="text-xs font-medium text-slate-400">
                        {a.type}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Edit balance"
                      onClick={() => {
                        setEditingId(a.id);
                        setEditBalance(String(a.balance));
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete account"
                      disabled={busyId === a.id}
                      onClick={() => handleDelete(a.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      {busyId === a.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-5 flex items-center gap-2">
                    <input
                      type="number"
                      step="0.01"
                      value={editBalance}
                      onChange={(e) => setEditBalance(e.target.value)}
                      className="w-full rounded-lg border border-indigo-300 px-3 py-1.5 text-sm outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === a.id}
                      onClick={() => handleSaveBalance(a.id)}
                      className="rounded-lg bg-indigo-600 p-2 text-white hover:bg-indigo-700"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <p className="mt-5 text-2xl font-extrabold text-slate-950">
                    {money(a.balance, a.currency)}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
