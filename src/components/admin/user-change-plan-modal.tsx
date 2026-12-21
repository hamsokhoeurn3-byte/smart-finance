"use client";

import { useState } from "react";
import { Loader2, ShieldCheck, Sparkles, X } from "lucide-react";
import { formatPrice } from "@/lib/plans";

export interface PlanOptionItem {
  id: string;
  slug: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  isActive: boolean;
}

export interface ChangePlanTargetUser {
  id: string;
  name: string;
  email: string;
  currentPlanId: string | null;
  currentPlan: string;
  currentPlanSlug: string | null;
  subscriptionStatus: string;
  subscriptionExpiresAt: string | null;
}

export interface UpdatedSubscriptionSnapshot {
  subscriptionId: string;
  currentPlanId: string;
  currentPlan: string;
  currentPlanSlug: string;
  subscriptionStatus: string;
  billingInterval: "MONTHLY" | "YEARLY";
  subscriptionExpiresAt: string | null;
  grantType: "STANDARD" | "PAYMENT_VERIFIED" | "ADMIN_GRANTED";
}

type DurationPreset = "1m" | "3m" | "6m" | "12m" | "custom" | "no_expiry";

export function UserChangePlanModal({
  target,
  plans,
  onClose,
  onSuccess,
}: {
  target: ChangePlanTargetUser;
  plans: PlanOptionItem[];
  onClose: () => void;
  onSuccess: (snapshot: UpdatedSubscriptionSnapshot, message: string) => void;
}) {
  const activePlans = plans.filter((p) => p.isActive);
  const defaultPlan =
    activePlans.find((p) => p.id !== target.currentPlanId) ??
    activePlans[0] ??
    plans[0];

  const [targetPlanId, setTargetPlanId] = useState(defaultPlan?.id || "");
  const [billingInterval, setBillingInterval] = useState<"MONTHLY" | "YEARLY">(
    "MONTHLY"
  );
  const [durationPreset, setDurationPreset] = useState<DurationPreset>("1m");
  const [customDays, setCustomDays] = useState("30");
  const [activationMethod, setActivationMethod] = useState<
    "PAYMENT_VERIFIED" | "ADMIN_GRANTED"
  >("PAYMENT_VERIFIED");
  const [paymentRef, setPaymentRef] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedPlan = plans.find((p) => p.id === targetPlanId);
  const isFreeSelected =
    selectedPlan !== undefined &&
    selectedPlan.monthlyPrice === 0 &&
    selectedPlan.yearlyPrice === 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!targetPlanId) {
      setError("Please select a target subscription plan.");
      return;
    }

    if (
      !isFreeSelected &&
      activationMethod === "ADMIN_GRANTED" &&
      reason.trim().length < 3
    ) {
      setError(
        "A reason (at least 3 characters) is required for complimentary upgrades."
      );
      return;
    }

    if (durationPreset === "custom") {
      const days = Number(customDays);
      if (!Number.isInteger(days) || days < 1 || days > 3650) {
        setError("Custom duration must be between 1 and 3650 days.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/subscriptions/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CHANGE_PLAN",
          userId: target.id,
          targetPlanId,
          billingInterval: isFreeSelected ? "MONTHLY" : billingInterval,
          activationMethod: isFreeSelected ? "ADMIN_GRANTED" : activationMethod,
          durationPreset: isFreeSelected ? "no_expiry" : durationPreset,
          customDays:
            !isFreeSelected && durationPreset === "custom"
              ? Number(customDays)
              : undefined,
          paymentRef:
            !isFreeSelected &&
            activationMethod === "PAYMENT_VERIFIED" &&
            paymentRef.trim()
              ? paymentRef.trim()
              : undefined,
          reason: reason.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to update customer subscription.");
        return;
      }

      const sub = data.subscription;
      const planName = sub?.plan?.name || selectedPlan?.name || "Updated";
      const methodLabel = isFreeSelected
        ? "Free plan"
        : activationMethod === "PAYMENT_VERIFIED"
          ? "Payment Verified"
          : "Complimentary";

      onSuccess(
        {
          subscriptionId: sub.id,
          currentPlanId: sub.plan.id,
          currentPlan: sub.plan.name,
          currentPlanSlug: sub.plan.slug,
          subscriptionStatus: sub.status,
          billingInterval: sub.billingInterval,
          subscriptionExpiresAt: sub.expiresAt || null,
          grantType: sub.grantType,
        },
        `Updated ${target.email} to ${planName} (${methodLabel}).`
      );
    } catch {
      setError("Network error while updating subscription. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-plan-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Admin · Manual Subscription Update
            </p>
            <h2
              id="change-plan-modal-title"
              className="mt-0.5 text-lg font-extrabold text-slate-950"
            >
              Change Customer Plan
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Customer Current Subscription Summary */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-slate-900">{target.name}</p>
              <p className="text-slate-500">{target.email}</p>
            </div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700">
              {target.currentPlan} · {target.subscriptionStatus}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Current Expiry:{" "}
            <span className="font-semibold text-slate-700">
              {target.subscriptionExpiresAt
                ? new Date(target.subscriptionExpiresAt).toLocaleDateString()
                : "No fixed expiry"}
            </span>
          </p>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {/* New Plan Selector */}
          <div>
            <label className="block font-semibold text-slate-700">
              New Subscription Plan
            </label>
            <select
              required
              value={targetPlanId}
              onChange={(e) => {
                setTargetPlanId(e.target.value);
                setError(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500"
            >
              {activePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatPrice(p.monthlyPrice)}/mo ·{" "}
                  {formatPrice(p.yearlyPrice)}/yr
                </option>
              ))}
            </select>
          </div>

          {!isFreeSelected && (
            <>
              {/* Billing Cycle & Duration */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-700">
                    Billing Cycle
                  </label>
                  <select
                    value={billingInterval}
                    onChange={(e) =>
                      setBillingInterval(
                        e.target.value as "MONTHLY" | "YEARLY"
                      )
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <option value="MONTHLY">
                      Monthly ({formatPrice(selectedPlan?.monthlyPrice ?? 0)})
                    </option>
                    <option value="YEARLY">
                      Yearly ({formatPrice(selectedPlan?.yearlyPrice ?? 0)})
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">
                    Subscription Duration
                  </label>
                  <select
                    value={durationPreset}
                    onChange={(e) =>
                      setDurationPreset(e.target.value as DurationPreset)
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <option value="1m">1 Month</option>
                    <option value="3m">3 Months</option>
                    <option value="6m">6 Months</option>
                    <option value="12m">12 Months</option>
                    <option value="custom">Custom Duration (days)</option>
                    {activationMethod === "ADMIN_GRANTED" && (
                      <option value="no_expiry">
                        No Fixed Expiry (Complimentary)
                      </option>
                    )}
                  </select>
                </div>
              </div>

              {durationPreset === "custom" && (
                <div>
                  <label className="block font-semibold text-slate-700">
                    Custom Duration (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    required
                    value={customDays}
                    onChange={(e) => setCustomDays(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              )}

              {/* Activation Method */}
              <div>
                <label className="block font-semibold text-slate-700">
                  Activation Method
                </label>
                <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActivationMethod("PAYMENT_VERIFIED");
                      if (durationPreset === "no_expiry") {
                        setDurationPreset("1m");
                      }
                    }}
                    className={`flex items-start gap-2 rounded-xl border p-3 text-left transition-colors ${
                      activationMethod === "PAYMENT_VERIFIED"
                        ? "border-emerald-500 bg-emerald-50/70 text-emerald-950"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <p className="font-bold">Payment Verified</p>
                      <p className="mt-0.5 text-[11px] opacity-80">
                        Records verified payment using server price.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivationMethod("ADMIN_GRANTED")}
                    className={`flex items-start gap-2 rounded-xl border p-3 text-left transition-colors ${
                      activationMethod === "ADMIN_GRANTED"
                        ? "border-indigo-500 bg-indigo-50/70 text-indigo-950"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <div>
                      <p className="font-bold">Complimentary Upgrade</p>
                      <p className="mt-0.5 text-[11px] opacity-80">
                        No payment record; reason required.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {activationMethod === "PAYMENT_VERIFIED" && (
                <div>
                  <label className="block font-semibold text-slate-700">
                    Payment Receipt / Reference ID (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="e.g. BANK-TX-2026-001"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              )}
            </>
          )}

          {/* Reason */}
          <div>
            <label className="block font-semibold text-slate-700">
              Reason for Change{" "}
              {!isFreeSelected && activationMethod === "ADMIN_GRANTED" ? (
                <span className="text-rose-600">*</span>
              ) : (
                <span className="font-normal text-slate-400">(optional)</span>
              )}
            </label>
            <textarea
              rows={2}
              maxLength={255}
              required={!isFreeSelected && activationMethod === "ADMIN_GRANTED"}
              placeholder={
                isFreeSelected
                  ? "e.g. Customer requested downgrade to Free plan"
                  : activationMethod === "ADMIN_GRANTED"
                    ? "Required: explain why this complimentary upgrade is being granted"
                    : "e.g. Verified bank transfer receipt"
              }
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            Pricing, expiration dates, and entitlements are calculated on the
            server. Existing customer accounts, budgets, transactions, and user
            roles will never be altered or deleted.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Confirm Plan Change
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
