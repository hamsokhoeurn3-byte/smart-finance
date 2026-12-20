import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  Download,
  Lock,
  PieChart,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getActiveSubscription } from "@/lib/entitlements";
import { AnimatedCounter, Reveal } from "@/components/motion";

export default async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) return null;

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [
    rows,
    totals,
    accounts,
    expensesWithCategory,
    budgets,
    currentMonthBudgetCount,
    activeSubResult,
  ] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId: user.id, status: "COMPLETED" },
      orderBy: { occurredAt: "desc" },
      take: 6,
      include: { category: true },
    }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: { userId: user.id, status: "COMPLETED" },
      _sum: { amount: true },
    }),
    prisma.account.findMany({
      where: { userId: user.id },
      select: { balance: true },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id, status: "COMPLETED", type: "EXPENSE" },
      include: { category: true },
    }),
    prisma.budget.findMany({
      where: { userId: user.id },
      orderBy: [{ year: "desc" }, { month: "desc" }],
      take: 4,
    }),
    prisma.budget.count({
      where: { userId: user.id, month: currentMonth, year: currentYear },
    }),
    getActiveSubscription(user.id),
  ]);

  const currentPlan = activeSubResult.ok ? activeSubResult.plan : null;
  const currentSub = activeSubResult.ok ? activeSubResult.subscription : null;
  const entitlements = activeSubResult.ok ? activeSubResult.entitlements : null;
  const canCsvExport = Boolean(entitlements?.implemented.csvExport);
  const canAdvancedAnalytics = Boolean(
    entitlements?.implemented.advancedAnalytics
  );

  const income = Number(
    totals.find((x) => x.type === "INCOME")?._sum.amount || 0
  );
  const expenses = Number(
    totals.find((x) => x.type === "EXPENSE")?._sum.amount || 0
  );
  const net = income - expenses;
  const totalBalance = accounts.reduce((sum, a) => sum + Number(a.balance), 0);
  const savingsRate = income > 0 ? Math.max(0, Math.round((net / income) * 100)) : 0;

  const money = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: user.currency,
    }).format(n);

  // Automatic expense breakdown by category
  const categoryTotalsMap = new Map<string, number>();
  for (const tx of expensesWithCategory) {
    const label = tx.category?.name || "Uncategorized";
    categoryTotalsMap.set(
      label,
      (categoryTotalsMap.get(label) || 0) + Number(tx.amount)
    );
  }
  const categoryBreakdown = Array.from(categoryTotalsMap.entries())
    .map(([name, amount]) => ({
      name,
      amount,
      percent: expenses > 0 ? Math.round((amount / expenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  // Automatic budget spent computation from monthly expenses
  const computedBudgets = budgets.map((b) => {
    const monthExpenses = expensesWithCategory.filter((tx) => {
      const d = tx.occurredAt;
      return d.getFullYear() === b.year && d.getMonth() + 1 === b.month;
    });
    const matched = monthExpenses.filter(
      (tx) =>
        tx.category?.name.toLowerCase() === b.name.toLowerCase()
    );
    const autoSpent = (matched.length > 0 ? matched : monthExpenses).reduce(
      (sum, tx) => sum + Number(tx.amount),
      0
    );
    const spent = Math.max(Number(b.spent), autoSpent);
    const limit = Number(b.amount);
    const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
    return {
      id: b.id,
      name: b.name,
      month: b.month,
      year: b.year,
      spent,
      limit,
      pct,
      over: spent > limit,
    };
  });

  const currencySymbol =
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: user.currency,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((p) => p.type === "currency")?.value || "$";

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Financial Overview
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Good day, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Your balances, cash flow, and budgets update automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/accounts"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition-all hover:bg-slate-50"
          >
            <CreditCard className="h-4 w-4" />
            Accounts
          </Link>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add transaction
          </Link>
        </div>
      </div>

      {/* Subscription Status & Usage Card */}
      <Reveal delay={20}>
        <section className="rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/50 p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-0.5 text-xs font-bold text-indigo-700">
                  <Sparkles className="h-3 w-3" />
                  {currentPlan ? `${currentPlan.name} Plan` : "No Active Plan"}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  {currentSub ? currentSub.status : activeSubResult.code}
                </span>
                {currentSub && (
                  <span className="text-xs text-slate-500">
                    {currentSub.billingInterval}
                    {currentSub.expiresAt
                      ? ` · Renews/Expires ${currentSub.expiresAt.toLocaleDateString()}`
                      : " · No expiration"}
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                <span>
                  Financial accounts:{" "}
                  <strong className="text-slate-950">
                    {accounts.length}/
                    {currentPlan?.maxAccounts === null ||
                    currentPlan?.maxAccounts === undefined
                      ? "∞"
                      : currentPlan.maxAccounts}
                  </strong>
                </span>
                <span>
                  Monthly budgets ({currentMonth}/{currentYear}):{" "}
                  <strong className="text-slate-950">
                    {currentMonthBudgetCount}/
                    {currentPlan?.maxMonthlyBudgets === null ||
                    currentPlan?.maxMonthlyBudgets === undefined
                      ? "∞"
                      : currentPlan.maxMonthlyBudgets}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {canCsvExport ? (
                <a
                  href="/api/exports/csv"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </a>
              ) : (
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  <Lock className="h-3.5 w-3.5" />
                  CSV Export (Plus+)
                </Link>
              )}

              <Link
                href="/subscription"
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Manage subscription
              </Link>
              <Link
                href="/pricing"
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Upgrade plan
              </Link>
            </div>
          </div>

          {!canAdvancedAnalytics && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-4 py-2.5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-indigo-600" />
                <span>
                  <strong>Advanced Analytics</strong> requires the{" "}
                  <strong>Pro</strong> plan or higher.
                </span>
              </span>
              <Link
                href="/pricing"
                className="font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View plans →
              </Link>
            </div>
          )}
        </section>
      </Reveal>

      {/* Animated KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Reveal delay={0}>
          <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Income
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-emerald-700">
              <AnimatedCounter
                value={income}
                prefix={currencySymbol}
                decimals={2}
              />
            </p>
          </article>
        </Reveal>

        <Reveal delay={60}>
          <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Expenses
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <ArrowDownRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-rose-700">
              <AnimatedCounter
                value={expenses}
                prefix={currencySymbol}
                decimals={2}
              />
            </p>
          </article>
        </Reveal>

        <Reveal delay={120}>
          <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Net Cash Flow
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-indigo-700">
              {net < 0 ? "−" : ""}
              <AnimatedCounter
                value={Math.abs(net)}
                prefix={currencySymbol}
                decimals={2}
              />
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Savings rate: <strong className="text-slate-700">{savingsRate}%</strong>
            </p>
          </article>
        </Reveal>

        <Reveal delay={180}>
          <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Account Balance
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-slate-950">
              <AnimatedCounter
                value={totalBalance}
                prefix={currencySymbol}
                decimals={2}
              />
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across {accounts.length} {accounts.length === 1 ? "account" : "accounts"}
            </p>
          </article>
        </Reveal>
      </section>

      {/* Automated Insights: Spending Breakdown & Active Budgets */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Reveal delay={80}>
          <div className="h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-bold text-slate-900">
                <PieChart className="h-4 w-4 text-indigo-600" />
                Spending by Category
              </h2>
              <Link
                href="/transactions"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Details
              </Link>
            </div>

            {categoryBreakdown.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                Record an expense to see automatic category analytics.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {categoryBreakdown.map((item) => (
                  <div key={item.name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        {item.name}
                      </span>
                      <span className="text-slate-500">
                        {money(item.amount)} ({item.percent}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-700"
                        style={{ width: `${Math.max(4, item.percent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Reveal>

        <Reveal delay={140}>
          <div className="h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900">
                Automatic Budget Health
              </h2>
              <Link
                href="/budgets"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Manage budgets
              </Link>
            </div>

            {computedBudgets.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No budgets yet. Create a monthly budget to track limits automatically.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {computedBudgets.map((b) => (
                  <div key={b.id}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {b.name}{" "}
                        <span className="font-normal text-slate-400">
                          ({b.month}/{b.year})
                        </span>
                      </span>
                      <span
                        className={`font-semibold ${
                          b.over
                            ? "text-rose-600"
                            : b.pct >= 80
                              ? "text-amber-600"
                              : "text-emerald-600"
                        }`}
                      >
                        {money(b.spent)} / {money(b.limit)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          b.over
                            ? "bg-rose-500"
                            : b.pct >= 80
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                        }`}
                        style={{ width: `${b.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Reveal>
      </section>

      {/* Recent Transactions */}
      <Reveal delay={160}>
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Recent Transactions</h2>
            <Link
              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              href="/transactions"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No transactions yet. Add your first income or expense.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {rows.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-4 py-3.5 text-sm transition-colors hover:bg-slate-50/70"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {t.description || t.category?.name || "Transaction"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {t.category?.name || "Uncategorized"} ·{" "}
                      {t.occurredAt.toLocaleDateString()}
                    </p>
                  </div>
                  <p
                    className={`font-bold ${
                      t.type === "INCOME" ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {t.type === "INCOME" ? "+" : "−"}
                    {money(Number(t.amount))}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </Reveal>
    </div>
  );
}
