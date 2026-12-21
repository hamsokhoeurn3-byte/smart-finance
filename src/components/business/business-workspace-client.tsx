"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Building2,
  Coins,
  Loader2,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Store,
  Users,
  Wallet,
} from "lucide-react";

export interface BusinessWorkspaceSummary {
  id: string;
  name: string;
  status: string;
  baseCurrency: "USD" | "KHR";
  defaultExchangeRate: number;
  khrRoundingUnit: number;
  ownerId: string;
  role: "OWNER" | "MANAGER" | "CASHIER" | "STOCK_CLERK";
  permissions: readonly string[];
  createdAt: string;
}

export interface BusinessAccountItem {
  id: string;
  name: string;
  type: "CASH" | "BANK" | "WALLET";
  currency: "USD" | "KHR";
  balance: number;
  status: "ACTIVE" | "ARCHIVED";
  createdAt: string;
}

export interface BusinessMemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: "OWNER" | "MANAGER" | "CASHIER" | "STOCK_CLERK";
  status: "ACTIVE" | "INVITED" | "SUSPENDED";
  permissions: readonly string[];
}

function formatBizMoney(amount: number, currency: "USD" | "KHR") {
  if (currency === "KHR") {
    return `${new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0,
    }).format(amount)} KHR`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

export function BusinessWorkspaceClient({
  initialBusiness,
  initialAccounts,
  initialMembers,
  canCreateBusiness,
  ownerEntitlementError,
}: {
  initialBusiness: BusinessWorkspaceSummary | null;
  initialAccounts: BusinessAccountItem[];
  initialMembers: BusinessMemberItem[];
  canCreateBusiness: boolean;
  ownerEntitlementError: string | null;
}) {
  const [business, setBusiness] = useState<BusinessWorkspaceSummary | null>(
    initialBusiness
  );
  const [accounts, setAccounts] =
    useState<BusinessAccountItem[]>(initialAccounts);
  const [members, setMembers] = useState<BusinessMemberItem[]>(initialMembers);

  // Create business form state
  const [createName, setCreateName] = useState("");
  const [createCurrency, setCreateCurrency] = useState<"USD" | "KHR">("USD");
  const [createRate, setCreateRate] = useState("4100");
  const [createRounding, setCreateRounding] = useState("100");

  // Edit settings form state
  const [editName, setEditName] = useState(initialBusiness?.name || "");
  const [editCurrency, setEditCurrency] = useState<"USD" | "KHR">(
    initialBusiness?.baseCurrency || "USD"
  );
  const [editRate, setEditRate] = useState(
    String(initialBusiness?.defaultExchangeRate ?? 4100)
  );
  const [editRounding, setEditRounding] = useState(
    String(initialBusiness?.khrRoundingUnit ?? 100)
  );

  // Create account form state
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<"CASH" | "BANK" | "WALLET">("CASH");
  const [accCurrency, setAccCurrency] = useState<"USD" | "KHR">("USD");
  const [accBalance, setAccBalance] = useState("0");

  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleCreateBusiness(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy("create");
    setNotice(null);
    try {
      const res = await fetch("/api/business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          baseCurrency: createCurrency,
          defaultExchangeRate: Number(createRate),
          khrRoundingUnit: Number(createRounding),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "Unable to create business workspace.",
        });
        return;
      }
      const created = data.business as BusinessWorkspaceSummary;
      setBusiness(created);
      setEditName(created.name);
      setEditCurrency(created.baseCurrency);
      setEditRate(String(created.defaultExchangeRate));
      setEditRounding(String(created.khrRoundingUnit));

      // Load initial members for the newly created business
      const memRes = await fetch(`/api/business/${created.id}/members`);
      if (memRes.ok) {
        const memData = await memRes.json();
        setMembers(memData.members || []);
      }
      setNotice({
        type: "success",
        text: `Business workspace "${created.name}" created successfully.`,
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!business || busy) return;
    setBusy("settings");
    setNotice(null);
    try {
      const res = await fetch(`/api/business/${business.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          baseCurrency: editCurrency,
          defaultExchangeRate: Number(editRate),
          khrRoundingUnit: Number(editRounding),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "Unable to update business settings.",
        });
        return;
      }
      setBusiness((prev) => (prev ? { ...prev, ...data.business } : data.business));
      setNotice({
        type: "success",
        text: "Business profile and USD/KHR exchange-rate settings saved.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!business || busy) return;
    setBusy("account");
    setNotice(null);
    try {
      const res = await fetch(`/api/business/${business.id}/accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: accName.trim(),
          type: accType,
          currency: accCurrency,
          balance: Number(accBalance),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || "Unable to create business account.",
        });
        return;
      }
      setAccounts((prev) => [...prev, data.account]);
      setAccName("");
      setAccBalance("0");
      setNotice({
        type: "success",
        text: `Created ${data.account.currency} ${data.account.type} account "${data.account.name}".`,
      });
    } finally {
      setBusy(null);
    }
  }

  // Case 1: No business workspace & not on Business plan
  if (!business && !canCreateBusiness) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Smart Finance · Business Workspace
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Grocery &amp; Mini-Mart Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage shop accounts, USD &amp; KHR exchange rates, and team roles
            completely separate from your Personal Finance workspace.
          </p>
        </div>

        <section className="rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/50 p-8 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100/80 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
            <Lock className="h-3.5 w-3.5" />
            Business Plan ($24.99/mo) Required
          </span>
          <h2 className="mt-4 flex items-center gap-2 text-2xl font-extrabold text-slate-950">
            <Store className="h-6 w-6 text-indigo-600" />
            Upgrade to Unlock Business Workspace
          </h2>
          <p className="mt-2.5 text-sm leading-6 text-slate-600">
            {ownerEntitlementError ||
              "Business Workspace is exclusively available on the Business plan ($24.99/month or $240/year)."}
          </p>
          <ul className="mt-5 grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
            <li>• Dedicated shop workspace separate from Personal Finance</li>
            <li>• Dual-currency USD &amp; KHR exchange-rate settings</li>
            <li>• Separate USD &amp; KHR Cash, Bank, and Wallet accounts</li>
            <li>• Staff roles &amp; permissions (Owner, Manager, Cashier, Stock Clerk)</li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              Upgrade to Business
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Personal Finance
            </Link>
          </div>
        </section>
      </div>
    );
  }

  // Case 2: Eligible Business plan user creating their first shop workspace
  if (!business && canCreateBusiness) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Business Workspace · Phase 1 Setup
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Create Your Shop Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Set up your grocery shop or mini-mart workspace. Business accounts
            and settings stay completely separate from your Personal Finance
            records.
          </p>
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
          onSubmit={handleCreateBusiness}
          className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Shop / Business Name
            </label>
            <input
              required
              minLength={2}
              maxLength={120}
              placeholder="e.g. Sokha Mini-Mart"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Base Currency
              </label>
              <select
                value={createCurrency}
                onChange={(e) =>
                  setCreateCurrency(e.target.value as "USD" | "KHR")
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="USD">USD ($)</option>
                <option value="KHR">KHR (៛)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Exchange Rate (KHR / 1 USD)
              </label>
              <input
                type="number"
                required
                min={100}
                max={50000}
                step="1"
                value={createRate}
                onChange={(e) => setCreateRate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                KHR Rounding Unit
              </label>
              <select
                value={createRounding}
                onChange={(e) => setCreateRounding(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="100">Nearest 100 KHR</option>
                <option value="50">Nearest 50 KHR</option>
                <option value="500">Nearest 500 KHR</option>
                <option value="1">Exact (1 KHR)</option>
              </select>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={busy === "create"}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy === "create" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Store className="h-4 w-4" />
              )}
              Create Business Workspace
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Case 3: Active Business Workspace Overview
  const canManageSettings = business!.permissions.includes(
    "business:manage_settings"
  );
  const canManageAccounts = business!.permissions.includes(
    "business:manage_accounts"
  );
  const canViewAccounts = business!.permissions.includes(
    "business:view_accounts"
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Business Workspace · Phase 1 Foundation
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-slate-950">
            <Store className="h-7 w-7 text-indigo-600" />
            {business!.name}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700">
              Your Role: {business!.role}
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
              Base: {business!.baseCurrency}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
              1 USD = {business!.defaultExchangeRate.toLocaleString()} KHR (round{" "}
              {business!.khrRoundingUnit} KHR)
            </span>
          </div>
        </div>

        <Link
          href="/dashboard"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
        >
          Switch to Personal Finance
        </Link>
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

      {/* KPI Overview */}
      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Coins className="h-4 w-4 text-indigo-600" />
            Exchange Rate
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {business!.defaultExchangeRate.toLocaleString()} KHR
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Per 1 USD · Base currency {business!.baseCurrency}
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Wallet className="h-4 w-4 text-emerald-600" />
            Business Accounts
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {accounts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Separate from Personal Finance accounts
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Users className="h-4 w-4 text-violet-600" />
            Team Members
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {members.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Inherits Owner&apos;s Business subscription
          </p>
        </article>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile & Currency Settings */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
            <Building2 className="h-4 w-4 text-indigo-600" />
            Business Profile &amp; USD / KHR Settings
          </h2>
          <form onSubmit={handleSaveSettings} className="mt-4 space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700">
                Business Name
              </label>
              <input
                required
                disabled={!canManageSettings}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs disabled:bg-slate-50"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block font-semibold text-slate-700">
                  Base Currency
                </label>
                <select
                  disabled={!canManageSettings}
                  value={editCurrency}
                  onChange={(e) =>
                    setEditCurrency(e.target.value as "USD" | "KHR")
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs disabled:bg-slate-50"
                >
                  <option value="USD">USD</option>
                  <option value="KHR">KHR</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  KHR / 1 USD
                </label>
                <input
                  type="number"
                  required
                  min={100}
                  max={50000}
                  disabled={!canManageSettings}
                  value={editRate}
                  onChange={(e) => setEditRate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  KHR Rounding
                </label>
                <select
                  disabled={!canManageSettings}
                  value={editRounding}
                  onChange={(e) => setEditRounding(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs disabled:bg-slate-50"
                >
                  <option value="100">100 KHR</option>
                  <option value="50">50 KHR</option>
                  <option value="500">500 KHR</option>
                  <option value="1">1 KHR</option>
                </select>
              </div>
            </div>

            {canManageSettings ? (
              <button
                type="submit"
                disabled={busy === "settings"}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {busy === "settings" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Settings
              </button>
            ) : (
              <p className="text-[11px] text-slate-500">
                Only OWNER or MANAGER roles can update business settings.
              </p>
            )}
          </form>
        </section>

        {/* Business Accounts */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
            <Wallet className="h-4 w-4 text-emerald-600" />
            Business Accounts (USD &amp; KHR)
          </h2>

          {!canViewAccounts ? (
            <p className="mt-4 text-xs text-slate-500">
              Your role ({business!.role}) does not have permission to view
              business accounts.
            </p>
          ) : (
            <>
              {accounts.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No business accounts yet. Add your USD Cash Drawer, KHR Cash
                  Drawer, or ABA Bank account below.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100 text-xs">
                  {accounts.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{a.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {a.type} · {a.currency} · {a.status}
                        </p>
                      </div>
                      <p className="font-bold text-slate-950">
                        {formatBizMoney(a.balance, a.currency)}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {canManageAccounts && (
                <form
                  onSubmit={handleCreateAccount}
                  className="mt-4 grid gap-2.5 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2"
                >
                  <input
                    required
                    placeholder="Account name (e.g. Cash Drawer USD)"
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 sm:col-span-2"
                  />
                  <select
                    value={accType}
                    onChange={(e) =>
                      setAccType(e.target.value as "CASH" | "BANK" | "WALLET")
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK">Bank</option>
                    <option value="WALLET">Wallet / KHQR</option>
                  </select>
                  <select
                    value={accCurrency}
                    onChange={(e) =>
                      setAccCurrency(e.target.value as "USD" | "KHR")
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="USD">USD</option>
                    <option value="KHR">KHR</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Opening balance"
                    value={accBalance}
                    onChange={(e) => setAccBalance(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <button
                    type="submit"
                    disabled={busy === "account"}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {busy === "account" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Add Account
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>

      {/* Team Members & Permissions */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
          <ShieldCheck className="h-4 w-4 text-indigo-600" />
          Business Membership &amp; Permissions
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-4">Member</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Permissions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">{m.name}</p>
                    <p className="text-[11px] text-slate-500">{m.email}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      {m.role}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {m.status}
                    </span>
                  </td>
                  <td className="py-3 text-[11px] text-slate-500">
                    {m.permissions.join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
