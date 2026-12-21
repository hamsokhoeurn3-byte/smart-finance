import { prisma } from "@/lib/prisma";
import { requireFeatureAccess } from "@/lib/entitlements";

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  month: number;
  year: number;
  income: number;
  expenses: number;
  netCashFlow: number;
  savingsRatePercent: number;
}

export interface CategorySpendingItem {
  category: string;
  amount: number;
  sharePercent: number;
  transactionCount: number;
}

export interface BudgetUtilizationItem {
  id: string;
  name: string;
  month: number;
  year: number;
  limit: number;
  spent: number;
  remaining: number;
  utilizationPercent: number;
  status: "ON_TRACK" | "WARNING" | "OVER_BUDGET";
}

export interface AdvancedDashboardData {
  planName: string;
  currency: string;
  generatedAt: string;
  period: {
    currentMonthLabel: string;
    previousMonthLabel: string;
    monthsIncluded: number;
  };
  currentMonth: {
    income: number;
    expenses: number;
    netCashFlow: number;
    savingsRatePercent: number;
  };
  previousMonth: {
    income: number;
    expenses: number;
    netCashFlow: number;
    savingsRatePercent: number;
  };
  comparison: {
    incomeDelta: number;
    incomeDeltaPercent: number | null;
    expenseDelta: number;
    expenseDeltaPercent: number | null;
    netCashFlowDelta: number;
    savingsRateDeltaPoints: number;
  };
  monthlyTrends: MonthlyTrendPoint[];
  categoryBreakdown: {
    scope: "CURRENT_MONTH" | "ALL_TIME";
    totalExpenses: number;
    items: CategorySpendingItem[];
  };
  budgetUtilization: {
    month: number;
    year: number;
    totalBudgeted: number;
    totalSpent: number;
    totalRemaining: number;
    overallUtilizationPercent: number;
    items: BudgetUtilizationItem[];
  };
  accountSummary: {
    totalBalance: number;
    accountCount: number;
  };
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function computeSavingsRate(income: number, net: number): number {
  if (income <= 0) return 0;
  return Math.max(-100, Math.min(100, Math.round((net / income) * 100)));
}

function computeDeltaPercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export async function getAuthorizedAdvancedDashboard(
  userId: string,
  currency: string,
  now: Date = new Date()
) {
  const access = await requireFeatureAccess(userId, "advancedDashboard");
  if (!access.allowed) {
    return {
      ok: false as const,
      status: access.status,
      code: access.code,
      error: access.error,
      requiredPlan: access.requiredPlan,
    };
  }

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  // Build rolling 6-month window ending in current month
  const buckets: MonthlyTrendPoint[] = [];
  const bucketMap = new Map<string, MonthlyTrendPoint>();
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(currentYear, now.getMonth() - offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const key = `${y}-${String(m).padStart(2, "0")}`;
    const point: MonthlyTrendPoint = {
      monthKey: key,
      label: `${MONTH_SHORT[m - 1]} ${y}`,
      month: m,
      year: y,
      income: 0,
      expenses: 0,
      netCashFlow: 0,
      savingsRatePercent: 0,
    };
    buckets.push(point);
    bucketMap.set(key, point);
  }

  const windowStart = new Date(currentYear, now.getMonth() - 5, 1, 0, 0, 0, 0);

  const [transactions, currentMonthBudgets, accounts] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        status: "COMPLETED",
        occurredAt: { gte: windowStart },
      },
      include: { category: { select: { name: true } } },
      orderBy: { occurredAt: "asc" },
    }),
    prisma.budget.findMany({
      where: { userId, month: currentMonth, year: currentYear },
      orderBy: { createdAt: "asc" },
    }),
    prisma.account.findMany({
      where: { userId },
      select: { balance: true },
    }),
  ]);

  const currentMonthKey = buckets[buckets.length - 1].monthKey;
  const previousMonthKey = buckets[buckets.length - 2].monthKey;

  const currentMonthCategoryMap = new Map<
    string,
    { amount: number; count: number }
  >();
  const windowCategoryMap = new Map<
    string,
    { amount: number; count: number }
  >();
  const currentMonthExpenseRows: Array<{
    amount: number;
    categoryName: string | null;
  }> = [];

  for (const tx of transactions) {
    const amt = Number(tx.amount);
    const key = `${tx.occurredAt.getFullYear()}-${String(
      tx.occurredAt.getMonth() + 1
    ).padStart(2, "0")}`;
    const bucket = bucketMap.get(key);
    if (bucket) {
      if (tx.type === "INCOME") {
        bucket.income = round2(bucket.income + amt);
      } else {
        bucket.expenses = round2(bucket.expenses + amt);
      }
    }

    if (tx.type === "EXPENSE") {
      const catName = tx.category?.name || "Uncategorized";
      const prevWin = windowCategoryMap.get(catName) || { amount: 0, count: 0 };
      windowCategoryMap.set(catName, {
        amount: round2(prevWin.amount + amt),
        count: prevWin.count + 1,
      });

      if (key === currentMonthKey) {
        const prevCur = currentMonthCategoryMap.get(catName) || {
          amount: 0,
          count: 0,
        };
        currentMonthCategoryMap.set(catName, {
          amount: round2(prevCur.amount + amt),
          count: prevCur.count + 1,
        });
        currentMonthExpenseRows.push({
          amount: amt,
          categoryName: tx.category?.name || null,
        });
      }
    }
  }

  for (const b of buckets) {
    b.netCashFlow = round2(b.income - b.expenses);
    b.savingsRatePercent = computeSavingsRate(b.income, b.netCashFlow);
  }

  const cur = bucketMap.get(currentMonthKey)!;
  const prev = bucketMap.get(previousMonthKey)!;

  // Prefer current month breakdown if expenses exist; fall back to 6-month window if current month is empty
  const useCurrentMonthBreakdown = currentMonthCategoryMap.size > 0;
  const activeCatMap = useCurrentMonthBreakdown
    ? currentMonthCategoryMap
    : windowCategoryMap;
  const totalCatExpenses = round2(
    Array.from(activeCatMap.values()).reduce((sum, v) => sum + v.amount, 0)
  );
  const categoryItems: CategorySpendingItem[] = Array.from(
    activeCatMap.entries()
  )
    .map(([category, v]) => ({
      category,
      amount: round2(v.amount),
      sharePercent:
        totalCatExpenses > 0
          ? Math.round((v.amount / totalCatExpenses) * 100)
          : 0,
      transactionCount: v.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Budget utilization & remaining balances for current month
  const budgetItems: BudgetUtilizationItem[] = currentMonthBudgets.map((b) => {
    const matchedExpenses = currentMonthExpenseRows.filter(
      (tx) =>
        tx.categoryName &&
        tx.categoryName.toLowerCase() === b.name.toLowerCase()
    );
    const autoSpent = matchedExpenses.reduce((sum, tx) => sum + tx.amount, 0);
    const spent = round2(Math.max(Number(b.spent), autoSpent));
    const limit = round2(Number(b.amount));
    const remaining = round2(limit - spent);
    const utilizationPercent =
      limit > 0 ? Math.round((spent / limit) * 100) : 0;
    const status: BudgetUtilizationItem["status"] =
      spent > limit
        ? "OVER_BUDGET"
        : utilizationPercent >= 80
          ? "WARNING"
          : "ON_TRACK";

    return {
      id: b.id,
      name: b.name,
      month: b.month,
      year: b.year,
      limit,
      spent,
      remaining,
      utilizationPercent,
      status,
    };
  });

  const totalBudgeted = round2(
    budgetItems.reduce((sum, b) => sum + b.limit, 0)
  );
  const totalBudgetSpent = round2(
    budgetItems.reduce((sum, b) => sum + b.spent, 0)
  );
  const totalBudgetRemaining = round2(totalBudgeted - totalBudgetSpent);
  const overallUtilizationPercent =
    totalBudgeted > 0
      ? Math.round((totalBudgetSpent / totalBudgeted) * 100)
      : 0;

  const totalBalance = round2(
    accounts.reduce((sum, a) => sum + Number(a.balance), 0)
  );

  const data: AdvancedDashboardData = {
    planName: access.plan.name,
    currency,
    generatedAt: now.toISOString(),
    period: {
      currentMonthLabel: cur.label,
      previousMonthLabel: prev.label,
      monthsIncluded: buckets.length,
    },
    currentMonth: {
      income: cur.income,
      expenses: cur.expenses,
      netCashFlow: cur.netCashFlow,
      savingsRatePercent: cur.savingsRatePercent,
    },
    previousMonth: {
      income: prev.income,
      expenses: prev.expenses,
      netCashFlow: prev.netCashFlow,
      savingsRatePercent: prev.savingsRatePercent,
    },
    comparison: {
      incomeDelta: round2(cur.income - prev.income),
      incomeDeltaPercent: computeDeltaPercent(cur.income, prev.income),
      expenseDelta: round2(cur.expenses - prev.expenses),
      expenseDeltaPercent: computeDeltaPercent(cur.expenses, prev.expenses),
      netCashFlowDelta: round2(cur.netCashFlow - prev.netCashFlow),
      savingsRateDeltaPoints: cur.savingsRatePercent - prev.savingsRatePercent,
    },
    monthlyTrends: buckets,
    categoryBreakdown: {
      scope: useCurrentMonthBreakdown ? "CURRENT_MONTH" : "ALL_TIME",
      totalExpenses: totalCatExpenses,
      items: categoryItems,
    },
    budgetUtilization: {
      month: currentMonth,
      year: currentYear,
      totalBudgeted,
      totalSpent: totalBudgetSpent,
      totalRemaining: totalBudgetRemaining,
      overallUtilizationPercent,
      items: budgetItems,
    },
    accountSummary: {
      totalBalance,
      accountCount: accounts.length,
    },
  };

  return { ok: true as const, data };
}
