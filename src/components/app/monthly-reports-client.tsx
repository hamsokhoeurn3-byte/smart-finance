"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Info,
  Loader2,
  PieChart,
  RotateCcw,
  Scale,
  TrendingUp,
} from "lucide-react";
import type { MonthlyReportData } from "@/lib/monthly-reports";

const MONTH_OPTIONS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const BAR_COLORS = [
  "bg-indigo-600",
  "bg-violet-500",
  "bg-sky-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
];

function money(n: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(n);
}

export function MonthlyReportsClient({
  initialReport,
  maxMonth,
  maxYear,
}: {
  initialReport: MonthlyReportData;
  maxMonth: number;
  maxYear: number;
}) {
  const [report, setReport] = useState<MonthlyReportData>(initialReport);
  const [month, setMonth] = useState(initialReport.period.month);
  const [year, setYear] = useState(initialReport.period.year);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | "INCOME" | "EXPENSE">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<"csv" | "xlsx" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const yearOptions: number[] = [];
  for (let y = maxYear; y >= Math.max(2020, maxYear - 6); y--) {
    yearOptions.push(y);
  }

  const isAtCurrentMonth = year === maxYear && month === maxMonth;

  async function fetchReport(opts: {
    nextMonth?: number;
    nextYear?: number;
    nextCategory?: string;
    nextType?: "" | "INCOME" | "EXPENSE";
    nextPage?: number;
  }) {
    const m = opts.nextMonth ?? month;
    const y = opts.nextYear ?? year;
    const cat = opts.nextCategory ?? categoryFilter;
    const typ = opts.nextType ?? typeFilter;
    const pg = opts.nextPage ?? page;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        month: String(m),
        year: String(y),
        page: String(pg),
        limit: "15",
      });
      if (cat) params.set("category", cat);
      if (typ) params.set("type", typ);

      const res = await fetch(`/api/reports/monthly?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Unable to load monthly report.");
        return;
      }
      setReport(data as MonthlyReportData);
      setMonth(m);
      setYear(y);
      setCategoryFilter(cat);
      setTypeFilter(typ);
      setPage(pg);
    } catch {
      setError("Network error while loading report. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function stepMonth(delta: -1 | 1) {
    const d = new Date(year, month - 1 + delta, 1);
    const nextY = d.getFullYear();
    const nextM = d.getMonth() + 1;
    if (nextY > maxYear || (nextY === maxYear && nextM > maxMonth)) return;
    fetchReport({
      nextMonth: nextM,
      nextYear: nextY,
      nextCategory: "",
      nextType: "",
      nextPage: 1,
    });
  }

  function handleYearChange(newYear: number) {
    const clampedMonth =
      newYear === maxYear && month > maxMonth ? maxMonth : month;
    fetchReport({
      nextMonth: clampedMonth,
      nextYear: newYear,
      nextCategory: "",
      nextType: "",
      nextPage: 1,
    });
  }

  const { summary, incomeAnalysis, expenseAnalysis, budgetPerformance, previousComparison } =
    report;

  const cashFlowMax = Math.max(
    1,
    summary.totalIncome,
    summary.totalExpenses,
    Math.abs(summary.netCashFlow)
  );

  async function handleExport(format: "csv" | "xlsx") {
    if (exporting) return;
    setExporting(format);
    setError(null);
    try {
      const mm = String(report.period.month).padStart(2, "0");
      const endpoint =
        format === "xlsx"
          ? `/api/reports/monthly/export-excel?month=${report.period.month}&year=${report.period.year}`
          : `/api/reports/monthly/export?month=${report.period.month}&year=${report.period.year}`;
      const fallbackName = `smart-finance-report-${report.period.year}-${mm}.${format}`;

      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setError(
          errData.error ||
            `Failed to export ${format.toUpperCase()} report. Please try again.`
        );
        return;
      }

      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") || "";
      const nameMatch = cd.match(/filename="([^"]+)"/i);
      const filename = nameMatch?.[1] || fallbackName;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError(
        `Network error while exporting ${format.toUpperCase()} report. Please try again.`
      );
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* A. Report Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Financial Reporting · {report.planName} Plan
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Monthly Reports
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
              <Calendar className="h-3.5 w-3.5 text-indigo-600" />
              {report.period.label}
            </span>
            <span>
              Generated: {new Date(report.generatedAt).toLocaleDateString()}
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
              Currency: {report.currency}
            </span>
          </div>
        </div>

        <div
          aria-label="Report export actions"
          className="flex shrink-0 flex-wrap items-center gap-3"
        >
          <button
            type="button"
            data-testid="export-csv-btn"
            disabled={loading || exporting !== null}
            onClick={() => handleExport("csv")}
            title="Download structured 7-section CSV for raw data analysis"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            {exporting === "csv" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>Export CSV Report</span>
          </button>

          <button
            type="button"
            data-testid="export-excel-btn"
            disabled={loading || exporting !== null}
            onClick={() => handleExport("xlsx")}
            title="Download formatted 6-sheet Excel workbook (.xlsx) for review"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
          >
            {exporting === "xlsx" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            <span>Export Excel Report (.xlsx)</span>
          </button>
        </div>
      </header>

      {/* B. Month Selector */}
      <section
        aria-label="Report period selector"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => stepMonth(-1)}
            aria-label="Previous month"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Prev
          </button>

          <select
            aria-label="Select month"
            disabled={loading}
            value={month}
            onChange={(e) =>
              fetchReport({
                nextMonth: Number(e.target.value),
                nextCategory: "",
                nextType: "",
                nextPage: 1,
              })
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
          >
            {MONTH_OPTIONS.map((opt) => {
              const isFuture = year === maxYear && opt.value > maxMonth;
              return (
                <option key={opt.value} value={opt.value} disabled={isFuture}>
                  {opt.label}
                </option>
              );
            })}
          </select>

          <select
            aria-label="Select year"
            disabled={loading}
            value={year}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading || isAtCurrentMonth}
            onClick={() => stepMonth(1)}
            aria-label="Next month"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {!isAtCurrentMonth && (
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              fetchReport({
                nextMonth: maxMonth,
                nextYear: maxYear,
                nextCategory: "",
                nextType: "",
                nextPage: 1,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Return to Current Month
          </button>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-24 rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-3 w-24 rounded bg-slate-200" />
                <div className="mt-3 h-6 w-32 rounded bg-slate-200" />
              </div>
            ))}
          </div>
          <div className="h-52 rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : (
        <>
          {/* C. 6 Financial Summary Cards */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Income
              </p>
              <p className="mt-2 text-2xl font-extrabold text-emerald-700">
                {money(summary.totalIncome, report.currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {incomeAnalysis.transactionCount}{" "}
                {incomeAnalysis.transactionCount === 1 ? "transaction" : "transactions"}
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Expenses
              </p>
              <p className="mt-2 text-2xl font-extrabold text-rose-700">
                {money(summary.totalExpenses, report.currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {expenseAnalysis.transactionCount}{" "}
                {expenseAnalysis.transactionCount === 1 ? "transaction" : "transactions"}
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Net Cash Flow
              </p>
              <p
                className={`mt-2 text-2xl font-extrabold ${
                  summary.netCashFlow >= 0 ? "text-indigo-700" : "text-rose-700"
                }`}
              >
                {summary.netCashFlow < 0 ? "−" : ""}
                {money(Math.abs(summary.netCashFlow), report.currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Income − Expenses</p>
            </article>

            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Savings Rate
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-950">
                {summary.savingsRatePercent}%
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.totalIncome > 0
                  ? "(Income − Expenses) / Income"
                  : "0% (no income recorded)"}
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Budget
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-950">
                {money(summary.totalBudget, report.currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {budgetPerformance.items.length} monthly{" "}
                {budgetPerformance.items.length === 1 ? "budget" : "budgets"}
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Remaining Budget
              </p>
              <p
                className={`mt-2 text-2xl font-extrabold ${
                  summary.remainingBudget >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {summary.remainingBudget < 0 ? "−" : ""}
                {money(Math.abs(summary.remainingBudget), report.currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {budgetPerformance.overallUtilizationPercent}% overall utilization
              </p>
            </article>
          </section>

          {/* G. Deterministic Financial Insights */}
          {report.insights.length > 0 && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
                Financial Insights ({report.period.label})
              </h2>
              <ul className="mt-3 space-y-2">
                {report.insights.map((ins, i) => (
                  <li
                    key={i}
                    className={`flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                      ins.tone === "positive"
                        ? "bg-emerald-50/80 text-emerald-900"
                        : ins.tone === "warning"
                          ? "bg-amber-50/90 text-amber-950"
                          : "bg-slate-50 text-slate-700"
                    }`}
                  >
                    {ins.tone === "positive" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : ins.tone === "warning" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    ) : (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    )}
                    <span>{ins.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* D. Monthly Cash Flow Chart & F. Previous-Month Comparison */}
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Monthly Cash Flow Chart */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
                <BarChart3 className="h-4 w-4 text-indigo-600" />
                Monthly Cash Flow · {report.period.label}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Visual comparison of income, expenses, and resulting net cash flow.
              </p>

              <div className="mt-6 space-y-4">
                {[
                  {
                    label: "Income",
                    value: summary.totalIncome,
                    color: "bg-emerald-500",
                    textClass: "text-emerald-700",
                  },
                  {
                    label: "Expenses",
                    value: summary.totalExpenses,
                    color: "bg-rose-500",
                    textClass: "text-rose-700",
                  },
                  {
                    label: "Net Cash Flow",
                    value: summary.netCashFlow,
                    color:
                      summary.netCashFlow >= 0 ? "bg-indigo-600" : "bg-rose-600",
                    textClass:
                      summary.netCashFlow >= 0
                        ? "text-indigo-700"
                        : "text-rose-700",
                  },
                ].map((bar) => {
                  const widthPct =
                    bar.value === 0
                      ? 0
                      : Math.max(
                          6,
                          Math.round((Math.abs(bar.value) / cashFlowMax) * 100)
                        );
                  return (
                    <div key={bar.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">
                          {bar.label}
                        </span>
                        <span className={`font-bold ${bar.textClass}`}>
                          {bar.value < 0 ? "−" : ""}
                          {money(Math.abs(bar.value), report.currency)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${bar.color}`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Previous-Month Comparison */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-950">
                Previous-Month Comparison
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                <strong>{report.period.label}</strong> vs{" "}
                <strong>{report.period.previousLabel}</strong>
              </p>

              <div className="mt-5 divide-y divide-slate-100 text-xs">
                {[
                  {
                    label: "Income",
                    prev: money(previousComparison.previousIncome, report.currency),
                    delta: previousComparison.incomeDelta,
                    pct: previousComparison.incomeDeltaPercent,
                    invertGood: false,
                  },
                  {
                    label: "Expenses",
                    prev: money(previousComparison.previousExpenses, report.currency),
                    delta: previousComparison.expenseDelta,
                    pct: previousComparison.expenseDeltaPercent,
                    invertGood: true,
                  },
                  {
                    label: "Net Cash Flow",
                    prev: money(previousComparison.previousNetCashFlow, report.currency),
                    delta: previousComparison.netCashFlowDelta,
                    pct: null,
                    invertGood: false,
                  },
                ].map((row) => {
                  const pos = row.delta > 0;
                  const good = row.invertGood ? !pos : pos;
                  return (
                    <div
                      key={row.label}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">{row.label}</p>
                        <p className="text-[11px] text-slate-400">
                          Prev ({report.period.previousLabel}): {row.prev}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 font-bold ${
                          row.delta === 0
                            ? "bg-slate-100 text-slate-600"
                            : good
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {row.delta > 0 && <ArrowUpRight className="h-3.5 w-3.5" />}
                        {row.delta < 0 && <ArrowDownRight className="h-3.5 w-3.5" />}
                        {row.delta > 0 ? "+" : row.delta < 0 ? "−" : ""}
                        {money(Math.abs(row.delta), report.currency)}
                        {row.pct !== null
                          ? ` (${row.pct > 0 ? "+" : ""}${row.pct}%)`
                          : ""}
                      </span>
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
                  <div>
                    <p className="font-semibold text-slate-800">Savings Rate</p>
                    <p className="text-[11px] text-slate-400">
                      Prev: {previousComparison.previousSavingsRatePercent}%
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 font-bold ${
                      previousComparison.savingsRateDeltaPoints === 0
                        ? "bg-slate-100 text-slate-600"
                        : previousComparison.savingsRateDeltaPoints > 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {previousComparison.savingsRateDeltaPoints > 0 ? "+" : ""}
                    {previousComparison.savingsRateDeltaPoints} pts
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* A. Income Analysis & B. Expense Analysis */}
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Income Analysis */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-950">
                Income Analysis
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-emerald-50/60 p-3.5 text-xs">
                <div>
                  <p className="text-slate-500">Total Income</p>
                  <p className="mt-0.5 text-base font-extrabold text-emerald-700">
                    {money(incomeAnalysis.total, report.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Income Transactions</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">
                    {incomeAnalysis.transactionCount}
                  </p>
                </div>
                <div className="col-span-2 border-t border-emerald-100 pt-2">
                  <p className="text-slate-500">Highest Income Transaction</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {incomeAnalysis.highestTransaction
                      ? `${incomeAnalysis.highestTransaction.description} — ${money(
                          incomeAnalysis.highestTransaction.amount,
                          report.currency
                        )} (${incomeAnalysis.highestTransaction.category})`
                      : "None recorded"}
                  </p>
                </div>
              </div>

              <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Income Sources by Category
              </h3>
              {incomeAnalysis.byCategory.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No income transactions in {report.period.label}.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {incomeAnalysis.byCategory.map((item) => (
                    <div key={item.category}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          {item.category} ({item.transactionCount} tx)
                        </span>
                        <span className="font-semibold text-emerald-700">
                          {money(item.amount, report.currency)} ({item.sharePercent}%)
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${Math.max(4, item.sharePercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expense Analysis */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-950">
                Expense Analysis
              </h2>
              <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-rose-50/60 p-3.5 text-xs">
                <div>
                  <p className="text-slate-500">Total Expenses</p>
                  <p className="mt-0.5 text-base font-extrabold text-rose-700">
                    {money(expenseAnalysis.total, report.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Transactions</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">
                    {expenseAnalysis.transactionCount}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Average</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">
                    {money(expenseAnalysis.averageAmount, report.currency)}
                  </p>
                </div>
                <div className="col-span-3 border-t border-rose-100 pt-2">
                  <p className="text-slate-500">Highest Expense Transaction</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {expenseAnalysis.highestTransaction
                      ? `${expenseAnalysis.highestTransaction.description} — ${money(
                          expenseAnalysis.highestTransaction.amount,
                          report.currency
                        )} (${expenseAnalysis.highestTransaction.category})`
                      : "None recorded"}
                  </p>
                </div>
              </div>

              <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Top Spending Categories
              </h3>
              {expenseAnalysis.topCategories.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No expense transactions in {report.period.label}.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {expenseAnalysis.topCategories.map((item) => (
                    <div key={item.category}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          {item.category} ({item.transactionCount} tx)
                        </span>
                        <span className="font-semibold text-rose-700">
                          {money(item.amount, report.currency)} ({item.sharePercent}%)
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-rose-500"
                          style={{ width: `${Math.max(4, item.sharePercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* E. Category Breakdown & C. Budget Performance */}
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Category Breakdown (Stacked Proportional Chart + Table) */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
                <PieChart className="h-4 w-4 text-indigo-600" />
                Category Spending Breakdown
              </h2>

              {expenseAnalysis.byCategory.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  No expense categories to display for {report.period.label}.
                </p>
              ) : (
                <>
                  {/* Stacked proportional bar */}
                  <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                    {expenseAnalysis.byCategory.map((item, idx) => (
                      <div
                        key={item.category}
                        title={`${item.category}: ${item.sharePercent}%`}
                        className={`h-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                        style={{ width: `${Math.max(2, item.sharePercent)}%` }}
                      />
                    ))}
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                          <th className="py-2 pr-3">Category</th>
                          <th className="py-2 pr-3 text-right">Amount</th>
                          <th className="py-2 pr-3 text-right">% Share</th>
                          <th className="py-2 text-right">Tx</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {expenseAnalysis.byCategory.map((item, idx) => (
                          <tr key={item.category}>
                            <td className="py-2.5 pr-3 font-semibold text-slate-800">
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className={`h-2.5 w-2.5 rounded-xs ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                                />
                                {item.category}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-right font-semibold text-slate-900">
                              {money(item.amount, report.currency)}
                            </td>
                            <td className="py-2.5 pr-3 text-right text-slate-600">
                              {item.sharePercent}%
                            </td>
                            <td className="py-2.5 text-right text-slate-500">
                              {item.transactionCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Budget Performance */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
                  <Scale className="h-4 w-4 text-indigo-600" />
                  Budget Performance
                </h2>
                <Link
                  href="/budgets"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Manage budgets
                </Link>
              </div>

              {budgetPerformance.items.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  <p>No monthly budgets configured for {report.period.label}.</p>
                  <Link
                    href="/budgets"
                    className="mt-2 inline-block font-semibold text-indigo-600 hover:underline"
                  >
                    Create a monthly budget →
                  </Link>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {budgetPerformance.items.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-900">{b.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            b.status === "OVER_BUDGET"
                              ? "bg-rose-100 text-rose-700"
                              : b.status === "WARNING"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {b.status === "OVER_BUDGET"
                            ? "Over Budget"
                            : b.status === "WARNING"
                              ? "Warning"
                              : "On Track"}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-slate-600">
                        <span>
                          Spent: <strong>{money(b.spent, report.currency)}</strong> /{" "}
                          {money(b.limit, report.currency)}
                        </span>
                        <span>
                          Remaining:{" "}
                          <strong
                            className={
                              b.remaining >= 0
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }
                          >
                            {b.remaining < 0 ? "−" : ""}
                            {money(Math.abs(b.remaining), report.currency)}
                          </strong>{" "}
                          ({b.utilizationPercent}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/80">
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
              )}
            </div>
          </section>

          {/* Phase 5: Monthly Transaction Details */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-950">
                  Transaction Details · {report.period.label}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {report.transactions.pagination.total} matching{" "}
                  {report.transactions.pagination.total === 1
                    ? "transaction"
                    : "transactions"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) =>
                    fetchReport({
                      nextCategory: e.target.value,
                      nextPage: 1,
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">All categories</option>
                  {report.availableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by type"
                  value={typeFilter}
                  onChange={(e) =>
                    fetchReport({
                      nextType: e.target.value as "" | "INCOME" | "EXPENSE",
                      nextPage: 1,
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">All types</option>
                  <option value="INCOME">Income</option>
                  <option value="EXPENSE">Expense</option>
                </select>

                <Link
                  href="/transactions"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-slate-50"
                >
                  Edit in Transactions
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>

            {report.transactions.items.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No transactions found for {report.period.label} with the current
                filters.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5">Account</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.transactions.items.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/60">
                        <td className="px-3 py-3 text-slate-500">
                          {new Date(tx.date).toLocaleDateString()}
                        </td>
                        <td className="px-3 py-3 font-semibold text-slate-900">
                          {tx.description}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {tx.category}
                        </td>
                        <td className="px-3 py-3 text-slate-500">
                          {tx.accountLabel}
                        </td>
                        <td className="px-3 py-3">
                          {tx.isTransfer ? (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              TRANSFER (Excluded)
                            </span>
                          ) : (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                tx.type === "INCOME"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {tx.type}
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-bold ${
                            tx.isTransfer
                              ? "text-slate-500"
                              : tx.type === "INCOME"
                                ? "text-emerald-700"
                                : "text-rose-700"
                          }`}
                        >
                          {tx.isTransfer
                            ? ""
                            : tx.type === "INCOME"
                              ? "+"
                              : "−"}
                          {money(tx.amount, report.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {report.transactions.pagination.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-end gap-2 text-xs">
                <button
                  type="button"
                  disabled={report.transactions.pagination.page <= 1}
                  onClick={() =>
                    fetchReport({
                      nextPage: report.transactions.pagination.page - 1,
                    })
                  }
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-slate-500">
                  Page {report.transactions.pagination.page} of{" "}
                  {report.transactions.pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={
                    report.transactions.pagination.page >=
                    report.transactions.pagination.totalPages
                  }
                  onClick={() =>
                    fetchReport({
                      nextPage: report.transactions.pagination.page + 1,
                    })
                  }
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
