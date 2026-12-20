"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Minus, Sparkles } from "lucide-react";
import { formatPrice, type SerializedPlan } from "@/lib/plans";

function formatLimit(value: number | null, unit: string): string {
  if (value === null) return "Unlimited";
  if (value === 0) return "Not included";
  return `${value} ${value === 1 ? unit : `${unit}s`}`;
}

function ComparisonCell({
  value,
  highlight = false,
  upcoming = false,
}: {
  value: string | boolean;
  highlight?: boolean;
  upcoming?: boolean;
}) {
  if (typeof value === "boolean") {
    if (!value) {
      return (
        <span className="inline-flex h-6 w-6 items-center justify-center text-slate-300">
          <Minus className="h-3.5 w-3.5" />
        </span>
      );
    }
    if (upcoming) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
          Planned
        </span>
      );
    }
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <Check className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      className={`text-xs font-semibold ${
        highlight ? "text-indigo-700" : "text-slate-700"
      }`}
    >
      {value}
    </span>
  );
}

export function PricingSectionClient({
  plans,
  isAuthenticated = false,
  currentPlanSlug = null,
  currentStatus = null,
  showComparison = true,
}: {
  plans: SerializedPlan[];
  isAuthenticated?: boolean;
  currentPlanSlug?: string | null;
  currentStatus?: string | null;
  showComparison?: boolean;
}) {
  const [interval, setInterval] = useState<"MONTHLY" | "YEARLY">("MONTHLY");

  const maxSavingsPercent = Math.max(
    0,
    ...plans.map((p) => p.yearlySavingsPercent)
  );

  const comparisonRows: Array<{
    feature: string;
    upcoming?: boolean;
    getValue: (p: SerializedPlan) => string | boolean;
  }> = [
    {
      feature: "Financial accounts",
      getValue: (p) => formatLimit(p.maxAccounts, "account"),
    },
    {
      feature: "Monthly budgets (per calendar month)",
      getValue: (p) => formatLimit(p.maxMonthlyBudgets, "budget"),
    },
    {
      feature: "Transactions",
      getValue: (p) => (p.slug === "free" ? "Basic" : "Unlimited"),
    },
    {
      feature: "Dashboard",
      getValue: (p) =>
        p.entitlements.implemented.advancedDashboard ? "Advanced" : "Basic",
    },
    {
      feature: "Monthly reports",
      getValue: (p) => p.entitlements.implemented.monthlyReports,
    },
    {
      feature: "CSV export",
      getValue: (p) => p.entitlements.implemented.csvExport,
    },
    {
      feature: "Advanced analytics",
      getValue: (p) => p.entitlements.implemented.advancedAnalytics,
    },
    {
      feature: "Priority support",
      getValue: (p) => p.entitlements.implemented.prioritySupport,
    },
    {
      feature: "Savings goals",
      upcoming: true,
      getValue: (p) => p.entitlements.upcoming.savingsGoals,
    },
    {
      feature: "PDF / Excel export",
      upcoming: true,
      getValue: (p) => p.entitlements.upcoming.pdfExcelExport,
    },
    {
      feature: "Team members",
      upcoming: true,
      getValue: (p) =>
        p.maxTeamMembers && p.maxTeamMembers > 0
          ? `Up to ${p.maxTeamMembers} (planned)`
          : false,
    },
    {
      feature: "Shared accounts",
      upcoming: true,
      getValue: (p) => p.entitlements.upcoming.sharedAccounts,
    },
    {
      feature: "Team expense management",
      upcoming: true,
      getValue: (p) => p.entitlements.upcoming.teamExpenseManagement,
    },
  ];

  return (
    <div>
      {/* Monthly / Yearly Toggle */}
      <div className="flex flex-col items-center justify-center gap-3">
        <div
          role="group"
          aria-label="Billing interval"
          className="inline-flex items-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
        >
          <button
            type="button"
            onClick={() => setInterval("MONTHLY")}
            className={`rounded-xl px-5 py-2 text-sm font-semibold transition-all duration-200 ${
              interval === "MONTHLY"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setInterval("YEARLY")}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold transition-all duration-200 ${
              interval === "YEARLY"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            <span>Yearly</span>
            {maxSavingsPercent > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  interval === "YEARLY"
                    ? "bg-emerald-400/20 text-emerald-100"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                Save {maxSavingsPercent}%
              </span>
            )}
          </button>
        </div>
        <p className="text-xs text-slate-500">
          {interval === "YEARLY"
            ? "Annual billing selected — save 20% compared to paying monthly."
            : "Switch to Yearly billing to save 20% on every paid plan."}
        </p>
      </div>

      {/* 4-Column Responsive Pricing Grid */}
      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const isFree = plan.monthlyPrice === 0 && plan.yearlyPrice === 0;
          const displayPrice =
            interval === "YEARLY" ? plan.yearlyPrice : plan.monthlyPrice;
          const effectiveMonthly =
            interval === "YEARLY" && !isFree
              ? (plan.yearlyPrice / 12).toFixed(2)
              : null;
          const isCurrent =
            currentPlanSlug === plan.slug && currentStatus === "ACTIVE";
          const isPending =
            currentPlanSlug === plan.slug &&
            currentStatus === "PENDING_APPROVAL";

          const targetHref = isFree
            ? isAuthenticated
              ? "/subscription"
              : "/register"
            : isAuthenticated
              ? `/checkout?plan=${plan.slug}&interval=${interval}`
              : `/register?plan=${plan.slug}&interval=${interval}`;

          return (
            <article
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-3xl bg-white p-6 transition-all duration-300 hover:-translate-y-1 ${
                plan.isPopular
                  ? "border-2 border-indigo-600 shadow-xl shadow-indigo-950/10 ring-4 ring-indigo-50"
                  : "border border-slate-200/90 shadow-xs hover:border-indigo-200 hover:shadow-lg"
              }`}
            >
              {plan.isPopular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-1 text-xs font-bold text-white shadow-sm">
                    <Sparkles className="h-3 w-3" />
                    Most Popular
                  </span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xl font-extrabold text-slate-950">
                    {plan.name}
                  </h3>
                  {isCurrent && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Current
                    </span>
                  )}
                  {isPending && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                      Pending
                    </span>
                  )}
                </div>

                <p className="mt-2 min-h-[3rem] text-xs leading-5 text-slate-600">
                  {plan.description}
                </p>

                {/* Price Block */}
                <div className="mt-5 border-y border-slate-100 py-5">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold tracking-tight text-slate-950">
                      {formatPrice(displayPrice)}
                    </span>
                    <span className="text-sm font-medium text-slate-500">
                      /{interval === "YEARLY" ? "year" : "month"}
                    </span>
                  </div>

                  {isFree ? (
                    <p className="mt-2 text-xs font-medium text-slate-400">
                      Free forever · No payment required
                    </p>
                  ) : interval === "YEARLY" ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        Save {plan.yearlySavingsPercent}% (
                        {formatPrice(plan.yearlySavingsAmount)}/yr)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        ${effectiveMonthly}/mo billed annually
                      </span>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      Or{" "}
                      <span className="font-semibold text-emerald-700">
                        {formatPrice(plan.yearlyPrice)}/year
                      </span>{" "}
                      (save {plan.yearlySavingsPercent}%)
                    </p>
                  )}
                </div>

                {/* Live Database Limits Summary */}
                <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50/90 p-3 text-xs text-slate-700">
                  <p>
                    <strong className="text-slate-900">Accounts:</strong>{" "}
                    {formatLimit(plan.maxAccounts, "account")}
                  </p>
                  <p>
                    <strong className="text-slate-900">Monthly budgets:</strong>{" "}
                    {formatLimit(plan.maxMonthlyBudgets, "budget")}
                  </p>
                </div>

                {/* Implemented Features */}
                <ul className="mt-4 space-y-2">
                  {plan.entitlements.implemented.basicDashboard && (
                    <li className="flex items-start gap-2 text-xs text-slate-600">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>
                        {plan.entitlements.implemented.advancedDashboard
                          ? "Advanced dashboard & insights"
                          : "Basic dashboard summary"}
                      </span>
                    </li>
                  )}
                  {plan.entitlements.implemented.monthlyReports && (
                    <li className="flex items-start gap-2 text-xs text-slate-600">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>Monthly reports</span>
                    </li>
                  )}
                  {plan.entitlements.implemented.csvExport && (
                    <li className="flex items-start gap-2 text-xs text-slate-600">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>CSV transaction export</span>
                    </li>
                  )}
                  {plan.entitlements.implemented.advancedAnalytics && (
                    <li className="flex items-start gap-2 text-xs text-slate-600">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>Advanced analytics API & trends</span>
                    </li>
                  )}
                  {plan.entitlements.implemented.prioritySupport && (
                    <li className="flex items-start gap-2 text-xs text-slate-600">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>Priority support</span>
                    </li>
                  )}
                  {(plan.entitlements.upcoming.savingsGoals ||
                    plan.entitlements.upcoming.pdfExcelExport ||
                    plan.entitlements.upcoming.teamMembers) && (
                    <li className="pt-1 text-[11px] font-medium text-amber-700">
                      + Upcoming roadmap features (coming soon)
                    </li>
                  )}
                </ul>
              </div>

              {/* Action CTA */}
              <div className="mt-7 pt-2">
                <Link
                  href={targetHref}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                    isCurrent
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : plan.isPopular
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700"
                        : "border border-slate-200 bg-slate-50 text-slate-900 hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
                  }`}
                >
                  {isCurrent
                    ? "Manage current plan"
                    : isFree
                      ? "Get started free"
                      : `Choose ${plan.name}`}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Paid approval notice */}
      <p className="mt-6 text-center text-xs text-slate-500">
        Paid plans require verified payment or administrator approval before
        activation. New accounts always start on the Free plan automatically.
      </p>

      {/* Plan Comparison Table */}
      {showComparison && (
        <section className="mt-16">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Compare Plans
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Full Feature Comparison
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              Features marked <strong className="text-amber-800">Coming soon / Planned</strong>{" "}
              are on the roadmap and are not yet active.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto rounded-3xl border border-slate-200/90 bg-white shadow-xs">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Feature
                  </th>
                  {plans.map((p) => (
                    <th
                      key={p.id}
                      className={`px-5 py-4 text-center ${
                        p.isPopular ? "bg-indigo-50/60" : ""
                      }`}
                    >
                      <p
                        className={`text-sm font-extrabold ${
                          p.isPopular ? "text-indigo-700" : "text-slate-950"
                        }`}
                      >
                        {p.name}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {formatPrice(
                          interval === "YEARLY" ? p.yearlyPrice : p.monthlyPrice
                        )}
                        /{interval === "YEARLY" ? "yr" : "mo"}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {comparisonRows.map((row) => (
                  <tr
                    key={row.feature}
                    className="transition-colors hover:bg-slate-50/60"
                  >
                    <td className="px-6 py-3.5 text-xs font-semibold text-slate-800 sm:text-sm">
                      <span>{row.feature}</span>
                      {row.upcoming && (
                        <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Coming soon
                        </span>
                      )}
                    </td>
                    {plans.map((p) => (
                      <td
                        key={p.id}
                        className={`px-5 py-3.5 text-center ${
                          p.isPopular ? "bg-indigo-50/30" : ""
                        }`}
                      >
                        <ComparisonCell
                          value={row.getValue(p)}
                          highlight={p.isPopular}
                          upcoming={row.upcoming}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
