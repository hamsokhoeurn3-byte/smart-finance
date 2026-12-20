"use client";

import { useState } from "react";
import {
  ArrowRightLeft,
  CalendarPlus,
  CheckCircle2,
  History,
  Loader2,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { formatPrice, type SerializedPlan } from "@/lib/plans";

export interface EnhancedSubscriptionRow {
  id: string;
  billingInterval: "MONTHLY" | "YEARLY";
  status: "ACTIVE" | "PENDING_APPROVAL" | "CANCELLED" | "EXPIRED";
  paymentVerified: boolean;
  grantType: "STANDARD" | "PAYMENT_VERIFIED" | "ADMIN_GRANTED";
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string; role: "USER" | "ADMIN" };
  plan: { id: string; name: string; slug: string };
}

interface HistoryEntry {
  id: string;
  action: string;
  fromPlan: string | null;
  toPlan: string | null;
  reason: string | null;
  createdAt: string;
}

export function SubscriptionsTabClient({
  plans,
  initialSubscriptions,
  onNotify,
}: {
  plans: SerializedPlan[];
  initialSubscriptions: EnhancedSubscriptionRow[];
  onNotify: (type: "success" | "error", text: string) => void;
}) {
  const [rows, setRows] = useState<EnhancedSubscriptionRow[]>(initialSubscriptions);
  const [q, setQ] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Modal state
  const [modalMode, setModalMode] = useState<
    null | "CHANGE_PLAN" | "EXTEND" | "REACTIVATE" | "HISTORY"
  >(null);
  const [activeRow, setActiveRow] = useState<EnhancedSubscriptionRow | null>(null);

  // Form state for Change Plan / Extend / Reactivate
  const [targetPlanId, setTargetPlanId] = useState("");
  const [billingInterval, setBillingInterval] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [activationMethod, setActivationMethod] = useState<
    "PAYMENT_VERIFIED" | "ADMIN_GRANTED"
  >("PAYMENT_VERIFIED");
  const [durationPreset, setDurationPreset] = useState<
    "1m" | "3m" | "6m" | "12m" | "custom" | "no_expiry"
  >("1m");
  const [customDays, setCustomDays] = useState("30");
  const [startsAt, setStartsAt] = useState("");
  const [reason, setReason] = useState("");
  const [paymentRef, setPaymentRef] = useState("");

  // History modal data
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);

  async function fetchSubscriptions(opts?: {
    nextQ?: string;
    nextPlan?: string;
    nextStatus?: string;
    nextPage?: number;
  }) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const qv = opts?.nextQ ?? q;
      const pv = opts?.nextPlan ?? planFilter;
      const sv = opts?.nextStatus ?? statusFilter;
      const pg = opts?.nextPage ?? page;
      if (qv.trim()) params.set("q", qv.trim());
      if (pv) params.set("plan", pv);
      if (sv) params.set("status", sv);
      params.set("page", String(pg));
      params.set("limit", "15");

      const res = await fetch(`/api/admin/subscriptions?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setRows(data.subscriptions || []);
      setPage(data.pagination?.page || 1);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }

  function openModal(
    mode: "CHANGE_PLAN" | "EXTEND" | "REACTIVATE",
    row: EnhancedSubscriptionRow
  ) {
    setActiveRow(row);
    setTargetPlanId(row.plan.id);
    setBillingInterval(row.billingInterval);
    setActivationMethod("PAYMENT_VERIFIED");
    setDurationPreset("1m");
    setCustomDays("30");
    setStartsAt(new Date().toISOString().slice(0, 10));
    setReason("");
    setPaymentRef("");
    setModalMode(mode);
  }

  async function openHistory(row: EnhancedSubscriptionRow) {
    setActiveRow(row);
    setModalMode("HISTORY");
    setHistoryLoading(true);
    setHistoryEntries([]);
    try {
      const res = await fetch(`/api/admin/subscriptions/${row.id}/history`);
      if (res.ok) {
        const data = await res.json();
        setHistoryEntries(data.history || []);
      }
    } finally {
      setHistoryLoading(false);
    }
  }

  async function handleModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRow || !modalMode || modalMode === "HISTORY" || submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/subscriptions/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: modalMode,
          userId: activeRow.user.id,
          subscriptionId: activeRow.id,
          targetPlanId: modalMode === "CHANGE_PLAN" ? targetPlanId : undefined,
          billingInterval,
          activationMethod,
          durationPreset,
          customDays:
            durationPreset === "custom" ? Number(customDays) : undefined,
          startsAt: startsAt ? new Date(startsAt).toISOString() : undefined,
          reason: reason.trim() || undefined,
          paymentRef:
            activationMethod === "PAYMENT_VERIFIED" && paymentRef.trim()
              ? paymentRef.trim()
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data.error || "Operation failed.");
        return;
      }
      setModalMode(null);
      setActiveRow(null);
      onNotify(
        "success",
        `Subscription ${modalMode.replace("_", " ").toLowerCase()} completed and logged.`
      );
      await fetchSubscriptions();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickCancel(row: EnhancedSubscriptionRow) {
    const ok = window.confirm(
      `Cancel ${row.user.email}'s ${row.plan.name} subscription? Active paid users will revert cleanly to the Free plan with all financial data preserved.`
    );
    if (!ok || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/subscriptions/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CANCEL",
          userId: row.user.id,
          subscriptionId: row.id,
          revertToFreeOnCancel: true,
          reason: "Cancelled by administrator from Plan Management",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data.error || "Failed to cancel subscription.");
        return;
      }
      onNotify("success", `Cancelled ${row.user.email}'s ${row.plan.name} subscription.`);
      await fetchSubscriptions();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickApprove(row: EnhancedSubscriptionRow) {
    if (!window.confirm(`Approve ${row.user.email}'s pending ${row.plan.name} subscription?`)) {
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/subscriptions/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "APPROVE" }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data.error || "Failed to approve subscription.");
        return;
      }
      onNotify("success", `Approved ${row.user.email}'s ${row.plan.name} subscription.`);
      await fetchSubscriptions();
    } finally {
      setSubmitting(false);
    }
  }

  const selectedModalPlan = plans.find((p) => p.id === targetPlanId);
  const selectedIsFree =
    selectedModalPlan !== undefined &&
    selectedModalPlan.monthlyPrice === 0 &&
    selectedModalPlan.yearlyPrice === 0;

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchSubscriptions({ nextPage: 1 });
        }}
        className="grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customer name or email..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>

        <select
          value={planFilter}
          onChange={(e) => {
            setPlanFilter(e.target.value);
            fetchSubscriptions({ nextPlan: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="">All plans</option>
          {plans.map((p) => (
            <option key={p.id} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            fetchSubscriptions({ nextStatus: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
          <option value="EXPIRED">EXPIRED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          Search
        </button>
      </form>

      {/* Subscriptions Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <table className="w-full min-w-[980px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3.5">Customer</th>
              <th className="px-3 py-3.5">Role</th>
              <th className="px-3 py-3.5">Plan &amp; Cycle</th>
              <th className="px-3 py-3.5">Status</th>
              <th className="px-3 py-3.5">Start Date</th>
              <th className="px-3 py-3.5">Expiration</th>
              <th className="px-3 py-3.5">Payment / Grant</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">
                  No subscription records match your filters.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-950">{row.user.name}</p>
                    <p className="text-slate-500">{row.user.email}</p>
                  </td>
                  <td className="px-3 py-3.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        row.user.role === "ADMIN"
                          ? "bg-indigo-50 text-indigo-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {row.user.role}
                    </span>
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="font-bold text-slate-900">{row.plan.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {row.billingInterval}
                    </p>
                  </td>
                  <td className="px-3 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        row.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700"
                          : row.status === "PENDING_APPROVAL"
                            ? "bg-amber-50 text-amber-800"
                            : row.status === "EXPIRED"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {row.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-slate-600">
                    {row.startsAt
                      ? new Date(row.startsAt).toLocaleDateString()
                      : "—"}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600">
                    {row.expiresAt
                      ? new Date(row.expiresAt).toLocaleDateString()
                      : "No expiry"}
                  </td>
                  <td className="px-3 py-3.5">
                    {row.grantType === "ADMIN_GRANTED" ? (
                      <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[10px] font-bold text-violet-700">
                        Admin Granted (No payment)
                      </span>
                    ) : row.paymentVerified ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        Payment Verified
                      </span>
                    ) : row.plan.slug === "free" ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        Free (No payment)
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Unverified
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => openModal("CHANGE_PLAN", row)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                      >
                        <ArrowRightLeft className="h-3 w-3" /> Change Plan
                      </button>

                      {row.status === "ACTIVE" && row.plan.slug !== "free" && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => openModal("EXTEND", row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                          <CalendarPlus className="h-3 w-3" /> Extend
                        </button>
                      )}

                      {row.status === "PENDING_APPROVAL" && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleQuickApprove(row)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Approve
                        </button>
                      )}

                      {(row.status === "EXPIRED" || row.status === "CANCELLED") && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => openModal("REACTIVATE", row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                        >
                          <RefreshCw className="h-3 w-3" /> Reactivate
                        </button>
                      )}

                      {(row.status === "ACTIVE" ||
                        row.status === "PENDING_APPROVAL") && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleQuickCancel(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <XCircle className="h-3 w-3" /> Cancel
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openHistory(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <History className="h-3 w-3" /> History
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => fetchSubscriptions({ nextPage: page - 1 })}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-slate-500">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => fetchSubscriptions({ nextPage: page + 1 })}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* CONFIRMATION MODAL: CHANGE PLAN / EXTEND / REACTIVATE */}
      {modalMode && modalMode !== "HISTORY" && activeRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleModalSubmit}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-950">
                  {modalMode === "CHANGE_PLAN"
                    ? "Change Customer Subscription Plan"
                    : modalMode === "EXTEND"
                      ? "Extend Subscription Duration"
                      : "Reactivate Subscription"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Customer: <strong className="text-slate-800">{activeRow.user.name}</strong>{" "}
                  ({activeRow.user.email}) · Current:{" "}
                  <strong>{activeRow.plan.name}</strong> ({activeRow.status})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-xs">
              {modalMode === "CHANGE_PLAN" && (
                <div>
                  <label className="block font-semibold text-slate-700">
                    New Plan
                  </label>
                  <select
                    required
                    value={targetPlanId}
                    onChange={(e) => setTargetPlanId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatPrice(p.monthlyPrice)}/mo ·{" "}
                        {formatPrice(p.yearlyPrice)}/yr
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!selectedIsFree && (
                <>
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
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      >
                        <option value="MONTHLY">Monthly</option>
                        <option value="YEARLY">Yearly</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700">
                        Duration (calculated on server)
                      </label>
                      <select
                        value={durationPreset}
                        onChange={(e) =>
                          setDurationPreset(
                            e.target.value as typeof durationPreset
                          )
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      >
                        <option value="1m">1 month</option>
                        <option value="3m">3 months</option>
                        <option value="6m">6 months</option>
                        <option value="12m">12 months</option>
                        <option value="custom">Custom (days)</option>
                        {modalMode !== "EXTEND" &&
                          activationMethod === "ADMIN_GRANTED" && (
                            <option value="no_expiry">
                              No fixed expiry (Complimentary only)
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
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                      />
                    </div>
                  )}

                  {modalMode !== "EXTEND" && (
                    <div>
                      <label className="block font-semibold text-slate-700">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={startsAt}
                        onChange={(e) => setStartsAt(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                      />
                    </div>
                  )}

                  {/* Two Activation Methods */}
                  <div>
                    <label className="block font-semibold text-slate-700">
                      Payment Handling Method
                    </label>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActivationMethod("PAYMENT_VERIFIED");
                          if (durationPreset === "no_expiry") {
                            setDurationPreset("1m");
                          }
                        }}
                        className={`rounded-xl border p-3 text-left ${
                          activationMethod === "PAYMENT_VERIFIED"
                            ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                            : "border-slate-200 text-slate-700"
                        }`}
                      >
                        <p className="font-bold">Payment Verified</p>
                        <p className="mt-0.5 text-[11px] opacity-80">
                          Records verified payment &amp; activates plan.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActivationMethod("ADMIN_GRANTED")}
                        className={`rounded-xl border p-3 text-left ${
                          activationMethod === "ADMIN_GRANTED"
                            ? "border-violet-600 bg-violet-50/70 text-violet-900"
                            : "border-slate-200 text-slate-700"
                        }`}
                      >
                        <p className="font-bold">Complimentary (Admin Granted)</p>
                        <p className="mt-0.5 text-[11px] opacity-80">
                          No fake payment; requires reason.
                        </p>
                      </button>
                    </div>
                  </div>

                  {activationMethod === "PAYMENT_VERIFIED" && (
                    <div>
                      <label className="block font-semibold text-slate-700">
                        Payment Reference / Receipt ID (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={paymentRef}
                        onChange={(e) => setPaymentRef(e.target.value)}
                        placeholder="e.g. ABA-REF-20261220"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                      />
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block font-semibold text-slate-700">
                  Reason for Change{" "}
                  {!selectedIsFree && activationMethod === "ADMIN_GRANTED"
                    ? "(required)"
                    : "(optional)"}
                </label>
                <textarea
                  rows={2}
                  required={
                    !selectedIsFree && activationMethod === "ADMIN_GRANTED"
                  }
                  minLength={
                    !selectedIsFree && activationMethod === "ADMIN_GRANTED"
                      ? 3
                      : 0
                  }
                  maxLength={255}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Document why this administrative change is being made..."
                  className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalMode(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm &amp; Apply
              </button>
            </div>
          </form>
        </div>
      )}

      {/* HISTORY MODAL */}
      {modalMode === "HISTORY" && activeRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-950">
                  Subscription History
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {activeRow.user.name} ({activeRow.user.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 divide-y divide-slate-100 text-xs">
              {historyLoading ? (
                <div className="py-8 text-center">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin text-indigo-600" />
                </div>
              ) : historyEntries.length === 0 ? (
                <p className="py-6 text-center text-slate-500">
                  No subscription history found.
                </p>
              ) : (
                historyEntries.map((h) => (
                  <div key={h.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                        {h.action}
                      </span>
                      <span className="text-slate-400">
                        {new Date(h.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {(h.fromPlan || h.toPlan) && (
                      <p className="mt-1 font-semibold text-slate-700">
                        {h.fromPlan || "None"} → {h.toPlan || "None"}
                      </p>
                    )}
                    {h.reason && (
                      <p className="mt-0.5 text-slate-500">{h.reason}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
