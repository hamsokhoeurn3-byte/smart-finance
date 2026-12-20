"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CreditCard,
  ExternalLink,
  History,
  Loader2,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { formatPrice, type SerializedPlan } from "@/lib/plans";
import {
  SubscriptionsTabClient,
  type EnhancedSubscriptionRow,
} from "@/components/admin/subscriptions-tab-client";

export type AdminSubscriptionItem = EnhancedSubscriptionRow;

export interface AdminPaymentItem {
  id: string;
  billingInterval: "MONTHLY" | "YEARLY";
  amount: number;
  currency: string;
  provider: "MANUAL" | "ABA_PAYWAY";
  status: "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";
  providerTxId: string | null;
  notes: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string };
  plan: { id: string; name: string; slug: string };
}

export interface AdminHistoryItem {
  id: string;
  action: string;
  reason: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string };
}

export interface AdminUserOption {
  id: string;
  name: string;
  email: string;
}

export function PlansManagerClient({
  initialPlans,
  initialSubscriptions,
  initialPayments,
  initialHistory,
  users,
}: {
  initialPlans: SerializedPlan[];
  initialSubscriptions: AdminSubscriptionItem[];
  initialPayments: AdminPaymentItem[];
  initialHistory: AdminHistoryItem[];
  users: AdminUserOption[];
}) {
  const [tab, setTab] = useState<"plans" | "subscriptions" | "payments">("plans");
  const [plans, setPlans] = useState<SerializedPlan[]>(initialPlans);
  const [payments, setPayments] = useState<AdminPaymentItem[]>(initialPayments);
  const [history] = useState<AdminHistoryItem[]>(initialHistory);

  const [payFilter, setPayFilter] = useState<string>("ALL");

  // Plan edit drafts
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        monthlyPrice: string;
        yearlyPrice: string;
        description: string;
        maxAccounts: string;
        maxMonthlyBudgets: string;
        maxTeamMembers: string;
        isPopular: boolean;
        isActive: boolean;
        csvExport: boolean;
        advancedAnalytics: boolean;
        monthlyReports: boolean;
        advancedDashboard: boolean;
        prioritySupport: boolean;
      }
    >
  >(() =>
    Object.fromEntries(
      initialPlans.map((p) => [
        p.id,
        {
          monthlyPrice: String(p.monthlyPrice),
          yearlyPrice: String(p.yearlyPrice),
          description: p.description,
          maxAccounts: p.maxAccounts === null ? "" : String(p.maxAccounts),
          maxMonthlyBudgets:
            p.maxMonthlyBudgets === null ? "" : String(p.maxMonthlyBudgets),
          maxTeamMembers:
            p.maxTeamMembers === null ? "" : String(p.maxTeamMembers),
          isPopular: p.isPopular,
          isActive: p.isActive,
          csvExport: p.entitlements.implemented.csvExport,
          advancedAnalytics: p.entitlements.implemented.advancedAnalytics,
          monthlyReports: p.entitlements.implemented.monthlyReports,
          advancedDashboard: p.entitlements.implemented.advancedDashboard,
          prioritySupport: p.entitlements.implemented.prioritySupport,
        },
      ])
    )
  );

  // Create new plan form
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [newPlan, setNewPlan] = useState({
    slug: "",
    name: "",
    description: "",
    monthlyPrice: "0",
    yearlyPrice: "0",
    maxAccounts: "",
    maxMonthlyBudgets: "",
    maxTeamMembers: "0",
  });

  // Manual payment form
  const [manualPay, setManualPay] = useState({
    userId: users[0]?.id || "",
    planId: initialPlans.find((p) => p.slug === "pro")?.id || initialPlans[0]?.id || "",
    billingInterval: "MONTHLY" as "MONTHLY" | "YEARLY",
    providerTxId: "",
    notes: "",
    activateSubscription: true,
  });

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function showNotice(type: "success" | "error", text: string) {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  }

  function updateDraft(
    planId: string,
    patch: Partial<(typeof drafts)[string]>
  ) {
    setDrafts((prev) => ({
      ...prev,
      [planId]: { ...prev[planId], ...patch },
    }));
  }

  async function savePlan(plan: SerializedPlan) {
    const d = drafts[plan.id];
    if (!d) return;
    setBusyId(plan.id);
    try {
      const res = await fetch(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthlyPrice: Number(d.monthlyPrice),
          yearlyPrice: Number(d.yearlyPrice),
          description: d.description.trim(),
          maxAccounts: d.maxAccounts.trim() === "" ? null : Number(d.maxAccounts),
          maxMonthlyBudgets:
            d.maxMonthlyBudgets.trim() === ""
              ? null
              : Number(d.maxMonthlyBudgets),
          maxTeamMembers:
            d.maxTeamMembers.trim() === "" ? null : Number(d.maxTeamMembers),
          isPopular: d.isPopular,
          isActive: d.isActive,
          entitlements: {
            implemented: {
              basicDashboard: true,
              advancedDashboard: d.advancedDashboard,
              monthlyReports: d.monthlyReports,
              csvExport: d.csvExport,
              advancedAnalytics: d.advancedAnalytics,
              prioritySupport: d.prioritySupport,
            },
            upcoming: plan.entitlements.upcoming,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to save plan.");
        return;
      }

      const updated: SerializedPlan = data.plan;
      setPlans((prev) =>
        prev.map((p) => {
          if (p.id === plan.id) return updated;
          return updated.isPopular ? { ...p, isPopular: false } : p;
        })
      );
      showNotice(
        "success",
        `Updated "${updated.name}" (${formatPrice(updated.monthlyPrice)}/mo, ${formatPrice(updated.yearlyPrice)}/yr).`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("new-plan");
    try {
      const res = await fetch("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: newPlan.slug,
          name: newPlan.name,
          description: newPlan.description,
          monthlyPrice: Number(newPlan.monthlyPrice),
          yearlyPrice: Number(newPlan.yearlyPrice),
          maxAccounts:
            newPlan.maxAccounts.trim() === "" ? null : Number(newPlan.maxAccounts),
          maxMonthlyBudgets:
            newPlan.maxMonthlyBudgets.trim() === ""
              ? null
              : Number(newPlan.maxMonthlyBudgets),
          maxTeamMembers:
            newPlan.maxTeamMembers.trim() === ""
              ? null
              : Number(newPlan.maxTeamMembers),
          features: ["Custom subscription plan"],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to create plan.");
        return;
      }
      const created: SerializedPlan = data.plan;
      setPlans((prev) => [...prev, created]);
      setDrafts((prev) => ({
        ...prev,
        [created.id]: {
          monthlyPrice: String(created.monthlyPrice),
          yearlyPrice: String(created.yearlyPrice),
          description: created.description,
          maxAccounts: created.maxAccounts === null ? "" : String(created.maxAccounts),
          maxMonthlyBudgets:
            created.maxMonthlyBudgets === null
              ? ""
              : String(created.maxMonthlyBudgets),
          maxTeamMembers:
            created.maxTeamMembers === null ? "" : String(created.maxTeamMembers),
          isPopular: created.isPopular,
          isActive: created.isActive,
          csvExport: created.entitlements.implemented.csvExport,
          advancedAnalytics: created.entitlements.implemented.advancedAnalytics,
          monthlyReports: created.entitlements.implemented.monthlyReports,
          advancedDashboard: created.entitlements.implemented.advancedDashboard,
          prioritySupport: created.entitlements.implemented.prioritySupport,
        },
      }));
      setShowNewPlan(false);
      setNewPlan({
        slug: "",
        name: "",
        description: "",
        monthlyPrice: "0",
        yearlyPrice: "0",
        maxAccounts: "",
        maxMonthlyBudgets: "",
        maxTeamMembers: "0",
      });
      showNotice("success", `Created plan "${created.name}".`);
    } finally {
      setBusyId(null);
    }
  }

  async function handlePaymentStatus(
    paymentId: string,
    status: "SUCCEEDED" | "FAILED"
  ) {
    setBusyId(paymentId);
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to update payment.");
        return;
      }
      setPayments((prev) =>
        prev.map((p) => (p.id === paymentId ? { ...p, status: data.payment.status } : p))
      );
      showNotice(
        "success",
        status === "SUCCEEDED"
          ? data.idempotent
            ? "Payment was already verified (idempotent no-op)."
            : "Payment verified and linked subscription activated."
          : "Payment marked FAILED; paid plan was not activated."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleRecordManualPayment(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("manual-pay");
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: manualPay.userId,
          planId: manualPay.planId,
          billingInterval: manualPay.billingInterval,
          providerTxId: manualPay.providerTxId.trim() || undefined,
          notes: manualPay.notes.trim() || undefined,
          activateSubscription: manualPay.activateSubscription,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to record payment.");
        return;
      }
      setPayments((prev) => [data.payment, ...prev]);
      setManualPay((prev) => ({ ...prev, providerTxId: "", notes: "" }));
      showNotice("success", "Authorized manual payment recorded.");
    } finally {
      setBusyId(null);
    }
  }

  const filteredPayments = payments.filter(
    (p) => payFilter === "ALL" || p.status === payFilter
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Admin · Billing &amp; Access Control
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Plan, Subscription &amp; Payment Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure plan prices, limits, and entitlements; manage user
            subscriptions; and verify authorized payments.
          </p>
        </div>

        <Link
          href="/pricing"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
        >
          <ExternalLink className="h-4 w-4" />
          View Public Pricing
        </Link>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
        {[
          { id: "plans", label: `Plans (${plans.length})`, icon: Sparkles },
          {
            id: "subscriptions",
            label: `Subscriptions (${initialSubscriptions.length})`,
            icon: Users,
          },
          {
            id: "payments",
            label: `Payments (${payments.length})`,
            icon: CreditCard,
          },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() =>
                setTab(t.id as "plans" | "subscriptions" | "payments")
              }
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                tab === t.id
                  ? "border-indigo-600 text-indigo-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PLAN MANAGEMENT */}
      {tab === "plans" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowNewPlan((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              {showNewPlan ? "Close Form" : "Create New Plan"}
            </button>
          </div>

          {showNewPlan && (
            <form
              onSubmit={handleCreatePlan}
              className="grid gap-3 rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs sm:grid-cols-2 lg:grid-cols-4"
            >
              <input
                required
                placeholder="Slug (e.g. starter)"
                value={newPlan.slug}
                onChange={(e) =>
                  setNewPlan((p) => ({ ...p, slug: e.target.value.toLowerCase() }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Plan Name"
                value={newPlan.name}
                onChange={(e) =>
                  setNewPlan((p) => ({ ...p, name: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="Monthly Price"
                value={newPlan.monthlyPrice}
                onChange={(e) =>
                  setNewPlan((p) => ({ ...p, monthlyPrice: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="Yearly Price"
                value={newPlan.yearlyPrice}
                onChange={(e) =>
                  setNewPlan((p) => ({ ...p, yearlyPrice: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Description"
                value={newPlan.description}
                onChange={(e) =>
                  setNewPlan((p) => ({ ...p, description: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                type="number"
                min="0"
                placeholder="Max Accounts (blank=Unlimited)"
                value={newPlan.maxAccounts}
                onChange={(e) =>
                  setNewPlan((p) => ({ ...p, maxAccounts: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busyId === "new-plan"}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Save New Plan
              </button>
            </form>
          )}

          <section className="grid gap-5 lg:grid-cols-2">
            {plans.map((plan) => {
              const d = drafts[plan.id];
              if (!d) return null;
              const isSaving = busyId === plan.id;

              return (
                <article
                  key={plan.id}
                  className={`rounded-2xl border bg-white p-6 shadow-xs ${
                    d.isPopular
                      ? "border-indigo-500 ring-2 ring-indigo-50"
                      : "border-slate-200/90"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-extrabold text-slate-950">
                        {plan.name}
                      </h2>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                        {plan.slug}
                      </span>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {plan.activeSubscribersCount ?? 0} active subscribers
                    </span>
                  </div>

                  {/* Prices */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Monthly Price (USD)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={d.monthlyPrice}
                        onChange={(e) =>
                          updateDraft(plan.id, { monthlyPrice: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Yearly Price (USD)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={d.yearlyPrice}
                        onChange={(e) =>
                          updateDraft(plan.id, { yearlyPrice: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold"
                      />
                    </div>
                  </div>

                  {/* Numeric Limits */}
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Max Accounts (blank=∞)
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Unlimited"
                        value={d.maxAccounts}
                        onChange={(e) =>
                          updateDraft(plan.id, { maxAccounts: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Max Budgets/Mo (blank=∞)
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Unlimited"
                        value={d.maxMonthlyBudgets}
                        onChange={(e) =>
                          updateDraft(plan.id, {
                            maxMonthlyBudgets: e.target.value,
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Max Team (planned)
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={d.maxTeamMembers}
                        onChange={(e) =>
                          updateDraft(plan.id, { maxTeamMembers: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  {/* Implemented Feature Toggles */}
                  <div className="mt-4 rounded-xl bg-slate-50/80 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Implemented Feature Permissions
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-700">
                      {[
                        ["advancedDashboard", "Advanced Dashboard"],
                        ["monthlyReports", "Monthly Reports"],
                        ["csvExport", "CSV Export"],
                        ["advancedAnalytics", "Advanced Analytics"],
                        ["prioritySupport", "Priority Support"],
                      ].map(([key, label]) => (
                        <label
                          key={key}
                          className="inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <input
                            type="checkbox"
                            checked={
                              d[key as keyof typeof d] as boolean
                            }
                            onChange={(e) =>
                              updateDraft(plan.id, { [key]: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-indigo-600"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={d.isPopular}
                          onChange={(e) =>
                            updateDraft(plan.id, { isPopular: e.target.checked })
                          }
                          className="h-4 w-4 accent-indigo-600"
                        />
                        Most Popular
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={d.isActive}
                          onChange={(e) =>
                            updateDraft(plan.id, { isActive: e.target.checked })
                          }
                          className="h-4 w-4 accent-indigo-600"
                        />
                        Active
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => savePlan(plan)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {isSaving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Save Plan
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      )}

      {/* TAB 2: SUBSCRIPTION MANAGEMENT */}
      {tab === "subscriptions" && (
        <div className="space-y-6">
          <SubscriptionsTabClient
            plans={plans}
            initialSubscriptions={initialSubscriptions}
            onNotify={showNotice}
          />

          {/* Audit History */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
              <History className="h-4 w-4 text-indigo-600" />
              <h2 className="font-bold text-slate-950">
                Recent Subscription Audit History
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-800">
                      {h.user.email}
                    </span>{" "}
                    ·{" "}
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700">
                      {h.action}
                    </span>
                    {h.reason && (
                      <span className="ml-2 text-slate-500">{h.reason}</span>
                    )}
                  </div>
                  <span className="text-slate-400">
                    {new Date(h.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: PAYMENT MANAGEMENT */}
      {tab === "payments" && (
        <div className="space-y-6">
          {/* ABA PayWay Status Notice */}
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">
                ABA PayWay Payment Gateway: Not Yet Configured
              </p>
              <p className="mt-0.5 text-amber-900">
                The database schema and provider enum (`ABA_PAYWAY`) are ready
                for future integration. Until merchant credentials and webhook
                signature verification are configured, use authorized manual
                payment recording and verification below.
              </p>
            </div>
          </div>

          {/* Record Authorized Manual Payment */}
          <form
            onSubmit={handleRecordManualPayment}
            className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
          >
            <h2 className="font-bold text-slate-950">
              Record Authorized Manual Payment
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <select
                required
                value={manualPay.userId}
                onChange={(e) =>
                  setManualPay((p) => ({ ...p, userId: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>

              <select
                required
                value={manualPay.planId}
                onChange={(e) =>
                  setManualPay((p) => ({ ...p, planId: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatPrice(p.monthlyPrice)}/mo ·{" "}
                    {formatPrice(p.yearlyPrice)}/yr)
                  </option>
                ))}
              </select>

              <select
                value={manualPay.billingInterval}
                onChange={(e) =>
                  setManualPay((p) => ({
                    ...p,
                    billingInterval: e.target.value as "MONTHLY" | "YEARLY",
                  }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="YEARLY">Yearly</option>
              </select>

              <input
                placeholder="Bank / Receipt Ref ID (optional)"
                value={manualPay.providerTxId}
                onChange={(e) =>
                  setManualPay((p) => ({ ...p, providerTxId: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={manualPay.activateSubscription}
                  onChange={(e) =>
                    setManualPay((p) => ({
                      ...p,
                      activateSubscription: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-indigo-600"
                />
                Verify payment &amp; activate subscription immediately
              </label>

              <button
                type="submit"
                disabled={busyId === "manual-pay"}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {busyId === "manual-pay" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Record Manual Payment
              </button>
            </div>
          </form>

          {/* Payment Filter & List */}
          <div className="flex flex-wrap items-center gap-2">
            {["ALL", "PENDING", "SUCCEEDED", "FAILED", "REFUNDED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setPayFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  payFilter === st
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="divide-y divide-slate-100">
              {filteredPayments.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">
                  No payment records found.
                </p>
              ) : (
                filteredPayments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {pay.user.name} ({pay.user.email}) —{" "}
                        <span className="text-indigo-700">
                          {formatPrice(pay.amount)} {pay.currency}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {pay.plan.name} ({pay.billingInterval}) · Provider:{" "}
                        <strong>{pay.provider}</strong>
                        {pay.providerTxId ? ` · Ref: ${pay.providerTxId}` : ""} ·{" "}
                        {new Date(pay.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          pay.status === "SUCCEEDED"
                            ? "bg-emerald-50 text-emerald-700"
                            : pay.status === "PENDING"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {pay.status}
                      </span>

                      {pay.status === "PENDING" && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === pay.id}
                            onClick={() =>
                              handlePaymentStatus(pay.id, "SUCCEEDED")
                            }
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Verify &amp; Activate
                          </button>
                          <button
                            type="button"
                            disabled={busyId === pay.id}
                            onClick={() => handlePaymentStatus(pay.id, "FAILED")}
                            className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            Mark Failed
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
