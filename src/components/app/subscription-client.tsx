"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Clock,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { formatPrice } from "@/lib/plans";

interface PendingRequest {
  id: string;
  planName: string;
  planSlug: string;
  billingInterval: string;
  createdAt: string;
  paymentAmount: number | null;
  paymentStatus: string | null;
}

interface HistoryRow {
  id: string;
  action: string;
  reason: string | null;
  createdAt: string;
}

export function SubscriptionClient({
  activePlan,
  pendingRequests,
  usage,
  history,
}: {
  activePlan: {
    id: string;
    planName: string;
    planSlug: string;
    status: string;
    billingInterval: string;
    startsAt: string | null;
    expiresAt: string | null;
    monthlyPrice: number;
    yearlyPrice: number;
  } | null;
  pendingRequests: PendingRequest[];
  usage: {
    accountsCount: number;
    maxAccounts: number | null;
    monthlyBudgetsCount: number;
    maxMonthlyBudgets: number | null;
    monthLabel: string;
  };
  history: HistoryRow[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel(subscriptionId?: string) {
    const confirmMsg = subscriptionId
      ? "Cancel this pending upgrade request?"
      : "Cancel your current paid subscription and return to the Free plan? All existing data will be preserved.";
    if (!window.confirm(confirmMsg)) return;

    setBusyId(subscriptionId || "active");
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/subscriptions/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to cancel subscription.");
        return;
      }
      setMessage(data.message);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const accPct =
    usage.maxAccounts && usage.maxAccounts > 0
      ? Math.min(100, Math.round((usage.accountsCount / usage.maxAccounts) * 100))
      : 0;
  const budPct =
    usage.maxMonthlyBudgets && usage.maxMonthlyBudgets > 0
      ? Math.min(
          100,
          Math.round((usage.monthlyBudgetsCount / usage.maxMonthlyBudgets) * 100)
        )
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Account Plan
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            My Subscription
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your plan, monitor usage limits, and review subscription
            history.
          </p>
        </div>

        <Link
          href="/pricing"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Sparkles className="h-4 w-4" />
          Upgrade Plan
        </Link>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Current Plan & Usage Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Current Plan
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-950">
                {activePlan ? activePlan.planName : "No Active Plan"}
              </h2>
            </div>
            {activePlan && (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                {activePlan.status}
              </span>
            )}
          </div>

          {activePlan && (
            <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-100 py-4 text-xs">
              <div>
                <dt className="text-slate-400">Billing Period</dt>
                <dd className="mt-1 font-bold text-slate-800">
                  {activePlan.billingInterval}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Price</dt>
                <dd className="mt-1 font-bold text-slate-800">
                  {formatPrice(
                    activePlan.billingInterval === "YEARLY"
                      ? activePlan.yearlyPrice
                      : activePlan.monthlyPrice
                  )}
                  /{activePlan.billingInterval === "YEARLY" ? "year" : "month"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Start Date</dt>
                <dd className="mt-1 font-semibold text-slate-700">
                  {activePlan.startsAt
                    ? new Date(activePlan.startsAt).toLocaleDateString()
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Expiration Date</dt>
                <dd className="mt-1 font-semibold text-slate-700">
                  {activePlan.expiresAt
                    ? new Date(activePlan.expiresAt).toLocaleDateString()
                    : "No expiration"}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Change / Upgrade Plan <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            {activePlan && activePlan.planSlug !== "free" && (
              <button
                type="button"
                disabled={busyId === "active"}
                onClick={() => handleCancel()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                {busyId === "active" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                Cancel Subscription
              </button>
            )}
          </div>
        </section>

        {/* Live Usage Meters */}
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Current Usage &amp; Plan Limits
          </h2>

          <div className="mt-5 space-y-5">
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-800">
                  Financial Accounts
                </span>
                <span className="font-bold text-slate-950">
                  {usage.accountsCount} /{" "}
                  {usage.maxAccounts === null ? "Unlimited" : usage.maxAccounts}
                </span>
              </div>
              {usage.maxAccounts !== null && (
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      usage.accountsCount >= usage.maxAccounts
                        ? "bg-rose-500"
                        : "bg-indigo-600"
                    }`}
                    style={{ width: `${accPct}%` }}
                  />
                </div>
              )}
              {usage.maxAccounts !== null &&
                usage.accountsCount >= usage.maxAccounts && (
                  <p className="mt-1.5 text-xs text-rose-600">
                    Account limit reached. Existing accounts remain accessible;
                    upgrade to add more.
                  </p>
                )}
            </div>

            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-800">
                  Monthly Budgets ({usage.monthLabel})
                </span>
                <span className="font-bold text-slate-950">
                  {usage.monthlyBudgetsCount} /{" "}
                  {usage.maxMonthlyBudgets === null
                    ? "Unlimited"
                    : usage.maxMonthlyBudgets}
                </span>
              </div>
              {usage.maxMonthlyBudgets !== null && (
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      usage.monthlyBudgetsCount >= usage.maxMonthlyBudgets
                        ? "bg-rose-500"
                        : "bg-indigo-600"
                    }`}
                    style={{ width: `${budPct}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Pending Upgrade Requests */}
      {pendingRequests.length > 0 && (
        <section className="rounded-3xl border border-amber-200 bg-amber-50/50 p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-amber-950">
            <Clock className="h-4 w-4 text-amber-700" />
            Pending Upgrade Requests
          </h2>
          <div className="mt-4 divide-y divide-amber-200/70">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {req.planName} ({req.billingInterval})
                  </p>
                  <p className="text-xs text-slate-600">
                    Requested {new Date(req.createdAt).toLocaleDateString()}
                    {req.paymentAmount !== null
                      ? ` · Amount: ${formatPrice(req.paymentAmount)} (${req.paymentStatus})`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/checkout?plan=${req.planSlug}&interval=${req.billingInterval}`}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-50"
                  >
                    Retry / View Checkout
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleCancel(req.id)}
                    className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Cancel Request
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Subscription History */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="font-bold text-slate-950">Subscription History</h2>
        </div>
        {history.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No history recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 text-xs"
              >
                <div>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700">
                    {h.action}
                  </span>
                  {h.reason && (
                    <span className="ml-2 text-slate-600">{h.reason}</span>
                  )}
                </div>
                <span className="text-slate-400">
                  {new Date(h.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
