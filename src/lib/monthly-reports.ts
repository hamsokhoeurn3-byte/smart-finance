import { prisma } from "@/lib/prisma";
import { requireFeatureAccess } from "@/lib/entitlements";

export interface ReportCategoryBreakdown {
  categoryId: string | null;
  category: string;
  amount: number;
  sharePercent: number;
  transactionCount: number;
}

export interface ReportTopTransaction {
  id: string;
  description: string;
  category: string;
  amount: number;
  occurredAt: string;
}

export interface ReportBudgetRow {
  id: string;
  name: string;
  limit: number;
  spent: number;
  remaining: number;
  utilizationPercent: number;
  status: "ON_TRACK" | "WARNING" | "OVER_BUDGET";
}

export interface ReportTransactionRow {
  id: string;
  date: string;
  description: string;
  category: string;
  categoryId: string | null;
  accountLabel: string;
  type: "INCOME" | "EXPENSE";
  status: string;
  isTransfer: boolean;
  amount: number;
}

export interface ReportInsight {
  tone: "positive" | "warning" | "neutral";
  text: string;
}

export interface MonthlyReportData {
  planName: string;
  currency: string;
  generatedAt: string;
  period: {
    month: number;
    year: number;
    label: string;
    previousMonth: number;
    previousYear: number;
    previousLabel: string;
    isCurrentMonth: boolean;
  };
  summary: {
    totalIncome: number;
    totalExpenses: number;
    netCashFlow: number;
    savingsRatePercent: number;
    totalBudget: number;
    totalBudgetSpent: number;
    remainingBudget: number;
    excludedTransfersCount: number;
  };
  incomeAnalysis: {
    total: number;
    transactionCount: number;
    highestTransaction: ReportTopTransaction | null;
    byCategory: ReportCategoryBreakdown[];
  };
  expenseAnalysis: {
    total: number;
    transactionCount: number;
    averageAmount: number;
    highestTransaction: ReportTopTransaction | null;
    byCategory: ReportCategoryBreakdown[];
    topCategories: ReportCategoryBreakdown[];
  };
  budgetPerformance: {
    totalBudget: number;
    totalSpent: number;
    totalRemaining: number;
    overallUtilizationPercent: number;
    items: ReportBudgetRow[];
  };
  previousComparison: {
    previousIncome: number;
    previousExpenses: number;
    previousNetCashFlow: number;
    previousSavingsRatePercent: number;
    incomeDelta: number;
    incomeDeltaPercent: number | null;
    expenseDelta: number;
    expenseDeltaPercent: number | null;
    netCashFlowDelta: number;
    savingsRateDeltaPoints: number;
  };
  insights: ReportInsight[];
  availableCategories: Array<{ id: string; name: string }>;
  transactions: {
    items: ReportTransactionRow[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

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

export function isInternalTransfer(tx: {
  description: string | null;
  category: { name: string } | null;
}): boolean {
  const cat = (tx.category?.name || "").trim().toLowerCase();
  if (cat === "transfer" || cat === "internal transfer" || cat === "account transfer") {
    return true;
  }
  const desc = (tx.description || "").trim();
  return /^(\[transfer\]|internal transfer\b|transfer between\b|account transfer\b)/i.test(
    desc
  );
}

export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function parseAndValidateReportPeriod(
  monthRaw: string | number | null | undefined,
  yearRaw: string | number | null | undefined,
  now: Date = new Date()
):
  | { ok: true; month: number; year: number }
  | { ok: false; status: number; error: string; code: string } {
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const month =
    monthRaw === null || monthRaw === undefined || monthRaw === ""
      ? curMonth
      : Number.parseInt(String(monthRaw), 10);
  const year =
    yearRaw === null || yearRaw === undefined || yearRaw === ""
      ? curYear
      : Number.parseInt(String(yearRaw), 10);

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_MONTH",
      error: "Month must be an integer between 1 and 12.",
    };
  }
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_YEAR",
      error: "Year must be a valid four-digit year between 2000 and 2100.",
    };
  }

  if (year > curYear || (year === curYear && month > curMonth)) {
    return {
      ok: false,
      status: 400,
      code: "FUTURE_MONTH_NOT_ALLOWED",
      error: "Reports cannot be generated for future months.",
    };
  }

  return { ok: true, month, year };
}

export async function getAuthorizedMonthlyReport(
  userId: string,
  currency: string,
  options: {
    month: number;
    year: number;
    categoryFilter?: string;
    typeFilter?: "INCOME" | "EXPENSE" | "";
    page?: number;
    limit?: number;
    includeAllTransactions?: boolean;
    now?: Date;
  }
) {
  const access = await requireFeatureAccess(userId, "monthlyReports");
  if (!access.allowed) {
    return {
      ok: false as const,
      status: access.status,
      code: access.code,
      error: access.error,
      requiredPlan: access.requiredPlan,
    };
  }

  const now = options.now ?? new Date();
  const { month, year } = options;
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(50, Math.max(1, options.limit ?? 15));

  const prevDate = new Date(year, month - 2, 1);
  const prevMonth = prevDate.getMonth() + 1;
  const prevYear = prevDate.getFullYear();

  const prevStart = new Date(prevYear, prevMonth - 1, 1, 0, 0, 0, 0);
  const curStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const curEnd = new Date(year, month, 1, 0, 0, 0, 0);

  const [rawTransactions, monthBudgets, userAccounts] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        status: "COMPLETED",
        occurredAt: { gte: prevStart, lt: curEnd },
      },
      include: { category: { select: { id: true, name: true } } },
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.budget.findMany({
      where: { userId, month, year },
      orderBy: { createdAt: "asc" },
    }),
    prisma.account.findMany({
      where: { userId },
      select: { name: true },
      orderBy: { createdAt: "asc" },
      take: 1,
    }),
  ]);

  const defaultAccountLabel = userAccounts[0]?.name || "Workspace Account";

  const curTxs = rawTransactions.filter((t) => t.occurredAt >= curStart);
  const prevTxs = rawTransactions.filter((t) => t.occurredAt < curStart);

  // Selected month aggregations (excluding internal transfers)
  let totalIncome = 0;
  let totalExpenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let excludedTransfersCount = 0;
  let highestIncome: ReportTopTransaction | null = null;
  let highestExpense: ReportTopTransaction | null = null;

  const incomeCatMap = new Map<
    string,
    { categoryId: string | null; amount: number; count: number }
  >();
  const expenseCatMap = new Map<
    string,
    { categoryId: string | null; amount: number; count: number }
  >();
  const availableCatMap = new Map<string, string>();
  const curNonTransferExpenses: Array<{
    amount: number;
    categoryName: string | null;
  }> = [];

  const allFormattedRows: ReportTransactionRow[] = [];

  for (const tx of curTxs) {
    const amt = Number(tx.amount);
    const catName = tx.category?.name || "Uncategorized";
    const catId = tx.category?.id || null;
    if (catId) availableCatMap.set(catId, catName);

    const transfer = isInternalTransfer(tx);

    allFormattedRows.push({
      id: tx.id,
      date: tx.occurredAt.toISOString(),
      description: tx.description || catName,
      category: catName,
      categoryId: catId,
      accountLabel: defaultAccountLabel,
      type: tx.type,
      status: tx.status,
      isTransfer: transfer,
      amount: round2(amt),
    });

    if (transfer) {
      excludedTransfersCount++;
      continue;
    }

    if (tx.type === "INCOME") {
      totalIncome = round2(totalIncome + amt);
      incomeCount++;
      if (!highestIncome || amt > highestIncome.amount) {
        highestIncome = {
          id: tx.id,
          description: tx.description || catName,
          category: catName,
          amount: round2(amt),
          occurredAt: tx.occurredAt.toISOString(),
        };
      }
      const prevEntry = incomeCatMap.get(catName) || {
        categoryId: catId,
        amount: 0,
        count: 0,
      };
      incomeCatMap.set(catName, {
        categoryId: catId,
        amount: round2(prevEntry.amount + amt),
        count: prevEntry.count + 1,
      });
    } else {
      totalExpenses = round2(totalExpenses + amt);
      expenseCount++;
      curNonTransferExpenses.push({
        amount: amt,
        categoryName: tx.category?.name || null,
      });
      if (!highestExpense || amt > highestExpense.amount) {
        highestExpense = {
          id: tx.id,
          description: tx.description || catName,
          category: catName,
          amount: round2(amt),
          occurredAt: tx.occurredAt.toISOString(),
        };
      }
      const prevEntry = expenseCatMap.get(catName) || {
        categoryId: catId,
        amount: 0,
        count: 0,
      };
      expenseCatMap.set(catName, {
        categoryId: catId,
        amount: round2(prevEntry.amount + amt),
        count: prevEntry.count + 1,
      });
    }
  }

  // Previous month aggregations (excluding internal transfers)
  let previousIncome = 0;
  let previousExpenses = 0;
  for (const tx of prevTxs) {
    if (isInternalTransfer(tx)) continue;
    const amt = Number(tx.amount);
    if (tx.type === "INCOME") {
      previousIncome = round2(previousIncome + amt);
    } else {
      previousExpenses = round2(previousExpenses + amt);
    }
  }

  const netCashFlow = round2(totalIncome - totalExpenses);
  const savingsRatePercent = computeSavingsRate(totalIncome, netCashFlow);
  const previousNetCashFlow = round2(previousIncome - previousExpenses);
  const previousSavingsRatePercent = computeSavingsRate(
    previousIncome,
    previousNetCashFlow
  );

  const incomeByCategory: ReportCategoryBreakdown[] = Array.from(
    incomeCatMap.entries()
  )
    .map(([category, v]) => ({
      categoryId: v.categoryId,
      category,
      amount: v.amount,
      sharePercent:
        totalIncome > 0 ? Math.round((v.amount / totalIncome) * 100) : 0,
      transactionCount: v.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  const expenseByCategory: ReportCategoryBreakdown[] = Array.from(
    expenseCatMap.entries()
  )
    .map(([category, v]) => ({
      categoryId: v.categoryId,
      category,
      amount: v.amount,
      sharePercent:
        totalExpenses > 0 ? Math.round((v.amount / totalExpenses) * 100) : 0,
      transactionCount: v.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  const averageExpenseAmount =
    expenseCount > 0 ? round2(totalExpenses / expenseCount) : 0;

  // Budget performance (matches Advanced Dashboard calculation rules)
  const budgetItems: ReportBudgetRow[] = monthBudgets.map((b) => {
    const matched = curNonTransferExpenses.filter(
      (tx) =>
        tx.categoryName &&
        tx.categoryName.toLowerCase() === b.name.toLowerCase()
    );
    const autoSpent = matched.reduce((sum, tx) => sum + tx.amount, 0);
    const spent = round2(Math.max(Number(b.spent), autoSpent));
    const limit = round2(Number(b.amount));
    const remaining = round2(limit - spent);
    const utilizationPercent =
      limit > 0 ? Math.round((spent / limit) * 100) : 0;
    const status: ReportBudgetRow["status"] =
      spent > limit
        ? "OVER_BUDGET"
        : utilizationPercent >= 80
          ? "WARNING"
          : "ON_TRACK";

    return {
      id: b.id,
      name: b.name,
      limit,
      spent,
      remaining,
      utilizationPercent,
      status,
    };
  });

  const totalBudget = round2(budgetItems.reduce((s, b) => s + b.limit, 0));
  const totalBudgetSpent = round2(budgetItems.reduce((s, b) => s + b.spent, 0));
  const remainingBudget = round2(totalBudget - totalBudgetSpent);
  const overallUtilizationPercent =
    totalBudget > 0 ? Math.round((totalBudgetSpent / totalBudget) * 100) : 0;

  const incomeDelta = round2(totalIncome - previousIncome);
  const incomeDeltaPercent = computeDeltaPercent(totalIncome, previousIncome);
  const expenseDelta = round2(totalExpenses - previousExpenses);
  const expenseDeltaPercent = computeDeltaPercent(
    totalExpenses,
    previousExpenses
  );
  const netCashFlowDelta = round2(netCashFlow - previousNetCashFlow);
  const savingsRateDeltaPoints = savingsRatePercent - previousSavingsRatePercent;

  // Deterministic, strictly data-backed insights
  const periodLabel = `${MONTH_NAMES[month - 1]} ${year}`;
  const prevLabel = `${MONTH_NAMES[prevMonth - 1]} ${prevYear}`;
  const insights: ReportInsight[] = [];

  if (incomeCount === 0 && expenseCount === 0) {
    insights.push({
      tone: "neutral",
      text: `No completed income or expense transactions were recorded in ${periodLabel}.`,
    });
  } else {
    if (previousExpenses > 0 && expenseDelta !== 0) {
      insights.push({
        tone: expenseDelta > 0 ? "warning" : "positive",
        text:
          expenseDelta > 0
            ? `Spending increased by ${expenseDeltaPercent ?? 0}% compared with ${prevLabel}.`
            : `Spending decreased by ${Math.abs(expenseDeltaPercent ?? 0)}% compared with ${prevLabel}.`,
      });
    }
    if (expenseByCategory.length > 0) {
      const top = expenseByCategory[0];
      insights.push({
        tone: "neutral",
        text: `The largest expense category was ${top.category} (${top.sharePercent}% of monthly expenses).`,
      });
    }
    if (previousIncome > 0 && incomeDelta > 0) {
      insights.push({
        tone: "positive",
        text: `Income increased by ${incomeDeltaPercent ?? 0}% compared with ${prevLabel}.`,
      });
    }
    if (totalIncome > 0 && savingsRateDeltaPoints > 0 && previousIncome > 0) {
      insights.push({
        tone: "positive",
        text: `Savings rate improved by +${savingsRateDeltaPoints} percentage points compared with ${prevLabel}.`,
      });
    }
    const highBudget = budgetItems.find((b) => b.utilizationPercent >= 90);
    if (highBudget) {
      insights.push({
        tone: "warning",
        text:
          highBudget.status === "OVER_BUDGET"
            ? `Budget "${highBudget.name}" exceeded its monthly limit (${highBudget.utilizationPercent}% used).`
            : `Budget "${highBudget.name}" utilization reached ${highBudget.utilizationPercent}%.`,
      });
    }
    if (excludedTransfersCount > 0) {
      insights.push({
        tone: "neutral",
        text: `${excludedTransfersCount} internal ${excludedTransfersCount === 1 ? "transfer was" : "transfers were"} excluded from income and expense totals.`,
      });
    }
  }

  // Filter & paginate transaction details
  const catFilter = (options.categoryFilter || "").trim();
  const typeFilter = options.typeFilter || "";
  const filteredRows = allFormattedRows.filter((row) => {
    if (catFilter && row.categoryId !== catFilter && row.category !== catFilter) {
      return false;
    }
    if (typeFilter && row.type !== typeFilter) {
      return false;
    }
    return true;
  });

  const totalFiltered = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / limit));
  const safePage = Math.min(page, totalPages);
  const pagedRows = options.includeAllTransactions
    ? filteredRows
    : filteredRows.slice((safePage - 1) * limit, safePage * limit);

  const report: MonthlyReportData = {
    planName: access.plan.name,
    currency,
    generatedAt: now.toISOString(),
    period: {
      month,
      year,
      label: periodLabel,
      previousMonth: prevMonth,
      previousYear: prevYear,
      previousLabel: prevLabel,
      isCurrentMonth:
        month === now.getMonth() + 1 && year === now.getFullYear(),
    },
    summary: {
      totalIncome,
      totalExpenses,
      netCashFlow,
      savingsRatePercent,
      totalBudget,
      totalBudgetSpent,
      remainingBudget,
      excludedTransfersCount,
    },
    incomeAnalysis: {
      total: totalIncome,
      transactionCount: incomeCount,
      highestTransaction: highestIncome,
      byCategory: incomeByCategory,
    },
    expenseAnalysis: {
      total: totalExpenses,
      transactionCount: expenseCount,
      averageAmount: averageExpenseAmount,
      highestTransaction: highestExpense,
      byCategory: expenseByCategory,
      topCategories: expenseByCategory.slice(0, 5),
    },
    budgetPerformance: {
      totalBudget,
      totalSpent: totalBudgetSpent,
      totalRemaining: remainingBudget,
      overallUtilizationPercent,
      items: budgetItems,
    },
    previousComparison: {
      previousIncome,
      previousExpenses,
      previousNetCashFlow,
      previousSavingsRatePercent,
      incomeDelta,
      incomeDeltaPercent,
      expenseDelta,
      expenseDeltaPercent,
      netCashFlowDelta,
      savingsRateDeltaPoints,
    },
    insights,
    availableCategories: Array.from(availableCatMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    transactions: {
      items: pagedRows,
      pagination: {
        page: safePage,
        limit,
        total: totalFiltered,
        totalPages,
      },
    },
  };

  return { ok: true as const, report, allRows: allFormattedRows };
}

export function buildMonthlyReportCsv(
  report: MonthlyReportData,
  allRows: ReportTransactionRow[]
): string {
  const row = (cells: Array<string | number>) =>
    cells.map((c) => escapeCsvCell(String(c))).join(",");

  const lines: string[] = [];

  // 1. Report Title and Reporting Period
  lines.push(row(["SECTION 1: REPORT TITLE & REPORTING PERIOD"]));
  lines.push(row(["Field", "Value"]));
  lines.push(row(["Report Title", "Smart Finance Monthly Financial Report"]));
  lines.push(row(["Reporting Period", report.period.label]));
  lines.push(row(["Generated Date", report.generatedAt.slice(0, 10)]));
  lines.push(row(["Currency", report.currency]));
  lines.push(row(["Subscription Plan", report.planName]));
  lines.push("");

  // 2. Financial Summary
  lines.push(row(["SECTION 2: FINANCIAL SUMMARY"]));
  lines.push(row(["Metric", "Amount / Value", "Currency"]));
  lines.push(row(["Total Income", report.summary.totalIncome.toFixed(2), report.currency]));
  lines.push(row(["Total Expenses", report.summary.totalExpenses.toFixed(2), report.currency]));
  lines.push(row(["Net Cash Flow", report.summary.netCashFlow.toFixed(2), report.currency]));
  lines.push(row(["Savings Rate", `${report.summary.savingsRatePercent}%`, ""]));
  lines.push(row(["Income Transactions", report.incomeAnalysis.transactionCount, ""]));
  lines.push(row(["Expense Transactions", report.expenseAnalysis.transactionCount, ""]));
  lines.push(row(["Total Budget", report.summary.totalBudget.toFixed(2), report.currency]));
  lines.push(row(["Budget Actual Spending", report.summary.totalBudgetSpent.toFixed(2), report.currency]));
  lines.push(row(["Remaining Budget", report.summary.remainingBudget.toFixed(2), report.currency]));
  lines.push(row(["Overall Budget Utilization", `${report.budgetPerformance.overallUtilizationPercent}%`, ""]));
  lines.push(row(["Excluded Internal Transfers", report.summary.excludedTransfersCount, ""]));
  lines.push("");

  // 3. Income Breakdown
  lines.push(row(["SECTION 3: INCOME BREAKDOWN"]));
  lines.push(row(["Category", "Amount", "Currency", "Share (%)", "Transaction Count"]));
  if (report.incomeAnalysis.byCategory.length === 0) {
    lines.push(row(["No income recorded", "0.00", report.currency, "0%", 0]));
  } else {
    for (const item of report.incomeAnalysis.byCategory) {
      lines.push(
        row([
          item.category,
          item.amount.toFixed(2),
          report.currency,
          `${item.sharePercent}%`,
          item.transactionCount,
        ])
      );
    }
    lines.push(
      row([
        "TOTAL INCOME",
        report.incomeAnalysis.total.toFixed(2),
        report.currency,
        "100%",
        report.incomeAnalysis.transactionCount,
      ])
    );
  }
  lines.push("");

  // 4. Expense Breakdown
  lines.push(row(["SECTION 4: EXPENSE BREAKDOWN"]));
  lines.push(row(["Category", "Amount", "Currency", "Share (%)", "Transaction Count"]));
  if (report.expenseAnalysis.byCategory.length === 0) {
    lines.push(row(["No expenses recorded", "0.00", report.currency, "0%", 0]));
  } else {
    for (const item of report.expenseAnalysis.byCategory) {
      lines.push(
        row([
          item.category,
          item.amount.toFixed(2),
          report.currency,
          `${item.sharePercent}%`,
          item.transactionCount,
        ])
      );
    }
    lines.push(
      row([
        "TOTAL EXPENSES",
        report.expenseAnalysis.total.toFixed(2),
        report.currency,
        "100%",
        report.expenseAnalysis.transactionCount,
      ])
    );
  }
  lines.push("");

  // 5. Budget Performance
  lines.push(row(["SECTION 5: BUDGET PERFORMANCE"]));
  lines.push(
    row([
      "Budget Name",
      "Budget Limit",
      "Actual Spending",
      "Remaining Balance",
      "Utilization (%)",
      "Status",
      "Currency",
    ])
  );
  if (report.budgetPerformance.items.length === 0) {
    lines.push(row(["No budgets for this month", "0.00", "0.00", "0.00", "0%", "N/A", report.currency]));
  } else {
    for (const b of report.budgetPerformance.items) {
      lines.push(
        row([
          b.name,
          b.limit.toFixed(2),
          b.spent.toFixed(2),
          b.remaining.toFixed(2),
          `${b.utilizationPercent}%`,
          b.status,
          report.currency,
        ])
      );
    }
    lines.push(
      row([
        "TOTAL BUDGETS",
        report.budgetPerformance.totalBudget.toFixed(2),
        report.budgetPerformance.totalSpent.toFixed(2),
        report.budgetPerformance.totalRemaining.toFixed(2),
        `${report.budgetPerformance.overallUtilizationPercent}%`,
        "",
        report.currency,
      ])
    );
  }
  lines.push("");

  // 6. Previous-Month Comparison
  lines.push(
    row([
      `SECTION 6: PREVIOUS-MONTH COMPARISON (${report.period.label} vs ${report.period.previousLabel})`,
    ])
  );
  lines.push(
    row([
      "Metric",
      report.period.label,
      report.period.previousLabel,
      "Difference",
      "% / Pts Change",
      "Currency",
    ])
  );
  lines.push(
    row([
      "Income",
      report.summary.totalIncome.toFixed(2),
      report.previousComparison.previousIncome.toFixed(2),
      report.previousComparison.incomeDelta.toFixed(2),
      report.previousComparison.incomeDeltaPercent !== null
        ? `${report.previousComparison.incomeDeltaPercent}%`
        : "N/A",
      report.currency,
    ])
  );
  lines.push(
    row([
      "Expenses",
      report.summary.totalExpenses.toFixed(2),
      report.previousComparison.previousExpenses.toFixed(2),
      report.previousComparison.expenseDelta.toFixed(2),
      report.previousComparison.expenseDeltaPercent !== null
        ? `${report.previousComparison.expenseDeltaPercent}%`
        : "N/A",
      report.currency,
    ])
  );
  lines.push(
    row([
      "Net Cash Flow",
      report.summary.netCashFlow.toFixed(2),
      report.previousComparison.previousNetCashFlow.toFixed(2),
      report.previousComparison.netCashFlowDelta.toFixed(2),
      "N/A",
      report.currency,
    ])
  );
  lines.push(
    row([
      "Savings Rate",
      `${report.summary.savingsRatePercent}%`,
      `${report.previousComparison.previousSavingsRatePercent}%`,
      `${report.previousComparison.savingsRateDeltaPoints} pts`,
      `${report.previousComparison.savingsRateDeltaPoints} pts`,
      "",
    ])
  );
  lines.push("");

  // 7. Detailed Transactions
  lines.push(row(["SECTION 7: DETAILED TRANSACTIONS"]));
  lines.push(
    row([
      "Date",
      "Description",
      "Type",
      "Category",
      "Status",
      "Account",
      "Internal Transfer",
      "Amount",
      "Currency",
    ])
  );
  if (allRows.length === 0) {
    lines.push(row(["No transactions recorded", "", "", "", "", "", "", "0.00", report.currency]));
  } else {
    for (const tx of allRows) {
      lines.push(
        row([
          tx.date.slice(0, 10),
          tx.description,
          tx.type,
          tx.category,
          tx.status,
          tx.accountLabel,
          tx.isTransfer ? "YES" : "NO",
          tx.amount.toFixed(2),
          report.currency,
        ])
      );
    }
  }

  // UTF-8 BOM ensures international characters display properly in Excel/Sheets
  return "\uFEFF" + lines.join("\r\n");
}
