"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  CreditCard,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { formatPrice, type SerializedPlan } from "@/lib/plans";

export function CheckoutClient({
  plans,
  initialPlanSlug,
  initialInterval,
  currentPlanName,
}: {
  plans: SerializedPlan[];
  initialPlanSlug: string;
  initialInterval: "MONTHLY" | "YEARLY";
  currentPlanName: string;
}) {
  const paidPlans = plans.filter(
    (p) => p.monthlyPrice > 0 || p.yearlyPrice > 0
  );
  const defaultPlan =
    paidPlans.find((p) => p.slug === initialPlanSlug) || paidPlans[0] || plans[0];

  const [selectedSlug, setSelectedSlug] = useState(defaultPlan?.slug || "pro");
  const [interval, setInterval] = useState<"MONTHLY" | "YEARLY">(
    initialInterval
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingResult, setPendingResult] = useState<{
    paymentId: string;
    amount: number;
    currency: string;
    message: string;
  } | null>(null);

  const selectedPlan =
    plans.find((p) => p.slug === selectedSlug) || defaultPlan;

  if (!selectedPlan) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        No subscription plans are currently available.
      </div>
    );
  }

  const serverPrice =
    interval === "YEARLY"
      ? selectedPlan.yearlyPrice
      : selectedPlan.monthlyPrice;

  async function handleCreatePendingCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planSlug: selectedPlan.slug,
          billingInterval: interval,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create checkout request.");
        return;
      }
      if (data.payment) {
        setPendingResult({
          paymentId: data.payment.id,
          amount: Number(data.payment.amount),
          currency: data.payment.currency,
          message: data.message,
        });
      }
    } catch {
      setError("Network error while creating checkout. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <div>
        <Link
          href="/pricing"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Pricing
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">
          Subscription Checkout
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Current active plan: <strong className="text-slate-800">{currentPlanName}</strong>.
          Your current plan stays active until payment is verified or approved
          by an administrator.
        </p>
      </div>

      {pendingResult ? (
        <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-7">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-amber-950">
                Pending Payment Verification
              </h2>
              <p className="mt-1.5 text-sm text-amber-900">
                {pendingResult.message}
              </p>
              <div className="mt-4 rounded-xl border border-amber-200 bg-white p-4 text-xs text-slate-700 space-y-1">
                <p>
                  <strong>Payment Reference ID:</strong>{" "}
                  <code>{pendingResult.paymentId}</code>
                </p>
                <p>
                  <strong>Plan:</strong> {selectedPlan.name} ({interval})
                </p>
                <p>
                  <strong>Amount Due:</strong> {formatPrice(pendingResult.amount)}{" "}
                  {pendingResult.currency}
                </p>
                <p>
                  <strong>Status:</strong>{" "}
                  <span className="font-semibold text-amber-700">
                    PENDING (Paid features remain locked until verified)
                  </span>
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/subscription"
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  View My Subscription
                </Link>
                <button
                  type="button"
                  onClick={() => setPendingResult(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Change selection
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Plan & Payment Method Selection */}
          <form
            onSubmit={handleCreatePendingCheckout}
            className="space-y-6 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7"
          >
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Select Plan
              </label>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                {paidPlans.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedSlug(p.slug)}
                    className={`rounded-xl border p-3.5 text-left transition-all ${
                      selectedSlug === p.slug
                        ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-100"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <p className="text-sm font-bold text-slate-950">{p.name}</p>
                    <p className="mt-1 text-xs font-semibold text-indigo-700">
                      {formatPrice(
                        interval === "YEARLY" ? p.yearlyPrice : p.monthlyPrice
                      )}
                      /{interval === "YEARLY" ? "yr" : "mo"}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                2. Billing Period
              </label>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setInterval("MONTHLY")}
                  className={`rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                    interval === "MONTHLY"
                      ? "border-indigo-600 bg-indigo-50/70 text-indigo-700"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  Monthly ({formatPrice(selectedPlan.monthlyPrice)}/mo)
                </button>
                <button
                  type="button"
                  onClick={() => setInterval("YEARLY")}
                  className={`rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                    interval === "YEARLY"
                      ? "border-indigo-600 bg-indigo-50/70 text-indigo-700"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  Yearly ({formatPrice(selectedPlan.yearlyPrice)}/yr · Save{" "}
                  {selectedPlan.yearlySavingsPercent}%)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                3. Payment Method
              </label>
              <div className="mt-2.5 space-y-2.5">
                {/* ABA PayWay — Not Yet Configured */}
                <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 opacity-75">
                  <div className="flex items-start gap-3">
                    <CreditCard className="mt-0.5 h-5 w-5 text-slate-400" />
                    <div>
                      <p className="text-sm font-bold text-slate-700">
                        ABA PayWay Online Checkout
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Online payment gateway is not yet configured.
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                    Not configured
                  </span>
                </div>

                {/* Manual / Admin Verified Request */}
                <div className="rounded-xl border-2 border-indigo-600 bg-indigo-50/30 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-950">
                    <ShieldCheck className="h-4 w-4 text-indigo-600" />
                    <span>Manual Payment &amp; Administrator Verification</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Submitting creates a <strong>PENDING</strong> payment record
                    and upgrade request. Your subscription activates only after
                    an administrator verifies payment.
                  </p>
                  <input
                    type="text"
                    maxLength={255}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional transfer reference or note for administrator"
                    className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition-all hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Pending Checkout ({formatPrice(serverPrice)})
            </button>
          </form>

          {/* Right: Server-Calculated Order Summary */}
          <aside className="h-fit rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Order Summary
            </h2>
            <div className="mt-4 space-y-3 border-b border-slate-100 pb-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Plan</span>
                <span className="font-bold text-slate-950">
                  {selectedPlan.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Billing cycle</span>
                <span className="font-semibold text-slate-800">{interval}</span>
              </div>
              {interval === "YEARLY" && selectedPlan.yearlySavingsAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Yearly savings</span>
                  <span className="font-bold">
                    −{formatPrice(selectedPlan.yearlySavingsAmount)} (
                    {selectedPlan.yearlySavingsPercent}%)
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-sm font-bold text-slate-900">
                Total Due
              </span>
              <span className="text-2xl font-extrabold text-slate-950">
                {formatPrice(serverPrice)}{" "}
                <span className="text-xs font-medium text-slate-500">
                  {selectedPlan.currency}
                </span>
              </span>
            </div>

            <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Accounts:{" "}
                {selectedPlan.maxAccounts === null
                  ? "Unlimited"
                  : selectedPlan.maxAccounts}
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Monthly budgets:{" "}
                {selectedPlan.maxMonthlyBudgets === null
                  ? "Unlimited"
                  : selectedPlan.maxMonthlyBudgets}
              </li>
              {selectedPlan.entitlements.implemented.csvExport && (
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  CSV transaction export unlocked
                </li>
              )}
              {selectedPlan.entitlements.implemented.advancedAnalytics && (
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Advanced analytics unlocked
                </li>
              )}
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
