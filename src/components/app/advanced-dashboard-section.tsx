import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  PieChart,
  Scale,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { AdvancedDashboardData } from "@/lib/advanced-dashboard";

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

function DeltaBadge({
  delta,
  deltaPercent,
  invertGood = false,
  currency,
}: {
  delta: number;
  deltaPercent: number | null;
  invertGood?: boolean;
  currency: string;
}) {
  if (delta === 0) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
        No change vs last mo
      </span>
    );
  }
  const isPositive = delta > 0;
  const isGood = invertGood ? !isPositive : isPositive;
  const sign = isPositive ? "+" : "−";
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        isGood
          ? "bg-emerald-50 text-emerald-700"
          : "bg-rose-50 text-rose-700"
      }`}
    >
      {isPositive ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      {sign}
      {formatMoney(Math.abs(delta), currency)}
      {deltaPercent !== null
        ? ` (${isPositive ? "+" : ""}${deltaPercent}%)`
        : ""}
    </span>
  );
}

export function AdvancedDashboardSection({
  data,
}: {
  data: AdvancedDashboardData;
}) {
  const { currency, currentMonth, previousMonth, comparison, monthlyTrends } =
    data;
  const maxTrendValue = Math.max(
    1,
    ...monthlyTrends.flatMap((m) => [m.income, m.expenses])
  );
  const hasAnyTrendData = monthlyTrends.some(
    (m) => m.income > 0 || m.expenses > 0
  );

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
            <Sparkles className="h-3 w-3" />
            Advanced Dashboard · {data.planName}
          </span>
          <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-slate-950">
            Monthly Performance &amp; Cash-Flow Insights
          </h2>
          <p className="text-xs text-slate-500">
            Comparing <strong>{data.period.currentMonthLabel}</strong> against{" "}
            <strong>{data.period.previousMonthLabel}</strong> using your live
            records.
          </p>
        </div>
      </div>

      {/* Month-over-Month Comparison Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {data.period.currentMonthLabel} Income
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatMoney(currentMonth.income, currency)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <DeltaBadge
              delta={comparison.incomeDelta}
              deltaPercent={comparison.incomeDeltaPercent}
              currency={currency}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Prev ({data.period.previousMonthLabel}):{" "}
            {formatMoney(previousMonth.income, currency)}
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {data.period.currentMonthLabel} Expenses
          </p>
          <p className="mt-2 text-2xl font-extrabold text-rose-700">
            {formatMoney(currentMonth.expenses, currency)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <DeltaBadge
              delta={comparison.expenseDelta}
              deltaPercent={comparison.expenseDeltaPercent}
              invertGood
              currency={currency}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Prev ({data.period.previousMonthLabel}):{" "}
            {formatMoney(previousMonth.expenses, currency)}
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Monthly Net Cash Flow
          </p>
          <p
            className={`mt-2 text-2xl font-extrabold ${
              currentMonth.netCashFlow >= 0
                ? "text-indigo-700"
                : "text-rose-700"
            }`}
          >
            {currentMonth.netCashFlow < 0 ? "−" : ""}
            {formatMoney(Math.abs(currentMonth.netCashFlow), currency)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <DeltaBadge
              delta={comparison.netCashFlowDelta}
              deltaPercent={null}
              currency={currency}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Prev: {formatMoney(previousMonth.netCashFlow, currency)}
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Monthly Savings Rate
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {currentMonth.income > 0 ? `${currentMonth.savingsRatePercent}%` : "0%"}
          </p>
          <p className="mt-2 text-[11px] font-semibold text-slate-600">
            {currentMonth.income === 0
              ? "No income recorded this month"
              : comparison.savingsRateDeltaPoints === 0
                ? "Same rate as last month"
                : `${comparison.savingsRateDeltaPoints > 0 ? "+" : ""}${comparison.savingsRateDeltaPoints} pts vs ${data.period.previousMonthLabel}`}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Prev: {previousMonth.savingsRatePercent}%
          </p>
        </article>
      </section>

      {/* 6-Month Income vs Expenses Trend Chart */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-bold text-slate-900">
              <BarChart3 className="h-4 w-4 text-indigo-600" />
              6-Month Income vs. Expenses Trend
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Side-by-side monthly comparison of completed income and expenses.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
              Income
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
              Expenses
            </span>
          </div>
        </div>

        {!hasAnyTrendData ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No completed transactions in the past 6 months yet. Add income or
            expenses to populate your monthly trend chart.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {monthlyTrends.map((m) => {
              const incHeight = Math.round((m.income / maxTrendValue) * 100);
              const expHeight = Math.round((m.expenses / maxTrendValue) * 100);
              return (
                <div
                  key={m.monthKey}
                  className="flex flex-col rounded-xl border border-slate-100 bg-slate-50/60 p-3"
                >
                  <div className="flex h-32 items-end justify-center gap-2.5 px-1">
                    <div className="flex h-full w-6 flex-col justify-end">
                      <div
                        title={`Income: ${formatMoney(m.income, currency)}`}
                        className="w-full rounded-t-md bg-emerald-500 transition-all duration-500"
                        style={{
                          height: m.income > 0 ? `${Math.max(8, incHeight)}%` : "2px",
                        }}
                      />
                    </div>
                    <div className="flex h-full w-6 flex-col justify-end">
                      <div
                        title={`Expenses: ${formatMoney(m.expenses, currency)}`}
                        className="w-full rounded-t-md bg-rose-500 transition-all duration-500"
                        style={{
                          height:
                            m.expenses > 0 ? `${Math.max(8, expHeight)}%` : "2px",
                        }}
                      />
                    </div>
                  </div>
                  <p className="mt-2.5 text-center text-xs font-bold text-slate-800">
                    {m.label}
                  </p>
                  <p className="mt-1 text-center text-[11px] text-slate-500">
                    Net:{" "}
                    <span
                      className={`font-semibold ${
                        m.netCashFlow >= 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {m.netCashFlow >= 0 ? "+" : "−"}
                      {formatMoney(Math.abs(m.netCashFlow), currency)}
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Spending Breakdown & Monthly Budget Utilization */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Category Spending Breakdown */}
        <div className="h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-bold text-slate-900">
                <PieChart className="h-4 w-4 text-indigo-600" />
                Spending Breakdown by Category
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {data.categoryBreakdown.scope === "CURRENT_MONTH"
                  ? `${data.period.currentMonthLabel} completed expenses`
                  : "Last 6 months completed expenses"}
              </p>
            </div>
            <Link
              href="/transactions"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Transactions
            </Link>
          </div>

          {data.categoryBreakdown.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No categorized expenses recorded yet.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {data.categoryBreakdown.items.slice(0, 6).map((item) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {item.category}{" "}
                      <span className="font-normal text-slate-400">
                        ({item.transactionCount} tx)
                      </span>
                    </span>
                    <span className="font-semibold text-slate-700">
                      {formatMoney(item.amount, currency)} ({item.sharePercent}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500"
                      style={{ width: `${Math.max(4, item.sharePercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Budget Utilization & Remaining Balances */}
        <div className="h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-bold text-slate-900">
                <Scale className="h-4 w-4 text-indigo-600" />
                Budget Utilization &amp; Remaining Balances
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {data.period.currentMonthLabel} budgets ({data.budgetUtilization.items.length}{" "}
                active)
              </p>
            </div>
            <Link
              href="/budgets"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Manage budgets
            </Link>
          </div>

          {data.budgetUtilization.items.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              <p>No monthly budgets set for {data.period.currentMonthLabel}.</p>
              <Link
                href="/budgets"
                className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:underline"
              >
                Create your first budget →
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-xl bg-slate-50 p-3 text-xs">
                <div>
                  <p className="text-[11px] text-slate-500">Total Budgeted</p>
                  <p className="font-bold text-slate-900">
                    {formatMoney(data.budgetUtilization.totalBudgeted, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Spent</p>
                  <p className="font-bold text-slate-900">
                    {formatMoney(data.budgetUtilization.totalSpent, currency)} (
                    {data.budgetUtilization.overallUtilizationPercent}%)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Remaining</p>
                  <p
                    className={`font-bold ${
                      data.budgetUtilization.totalRemaining >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {formatMoney(
                      data.budgetUtilization.totalRemaining,
                      currency
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3.5">
                {data.budgetUtilization.items.map((b) => (
                  <div key={b.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800">
                        {b.name}
                      </span>
                      <span
                        className={`font-semibold ${
                          b.status === "OVER_BUDGET"
                            ? "text-rose-600"
                            : b.status === "WARNING"
                              ? "text-amber-600"
                              : "text-emerald-700"
                        }`}
                      >
                        {formatMoney(b.spent, currency)} /{" "}
                        {formatMoney(b.limit, currency)} ·{" "}
                        {b.remaining >= 0
                          ? `${formatMoney(b.remaining, currency)} left`
                          : `${formatMoney(Math.abs(b.remaining), currency)} over`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          b.status === "OVER_BUDGET"
                            ? "bg-rose-500"
                            : b.status === "WARNING"
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(2, b.utilizationPercent))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Account Liquidity Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-5 py-3.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-2">
          <Wallet className="h-4 w-4 text-indigo-600" />
          <span>
            Tracked Liquidity across{" "}
            <strong className="text-slate-900">
              {data.accountSummary.accountCount}
            </strong>{" "}
            {data.accountSummary.accountCount === 1 ? "account" : "accounts"}:{" "}
            <strong className="text-slate-950">
              {formatMoney(data.accountSummary.totalBalance, currency)}
            </strong>
          </span>
        </span>
        <Link
          href="/accounts"
          className="font-semibold text-indigo-600 hover:underline"
        >
          Manage accounts →
        </Link>
      </div>
    </div>
  );
}
