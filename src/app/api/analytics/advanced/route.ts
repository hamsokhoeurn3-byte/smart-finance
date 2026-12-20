import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireFeatureAccess } from "@/lib/entitlements";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const access = await requireFeatureAccess(user.id, "advancedAnalytics");
  if (!access.allowed) {
    return NextResponse.json(
      {
        error: access.error,
        code: access.code,
        requiredPlan: access.requiredPlan,
      },
      { status: access.status }
    );
  }

  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id, status: "COMPLETED" },
    include: { category: { select: { name: true } } },
    orderBy: { occurredAt: "asc" },
  });

  let totalIncome = 0;
  let totalExpenses = 0;
  const monthlyMap = new Map<
    string,
    { month: string; income: number; expenses: number; net: number }
  >();
  const categoryMap = new Map<string, number>();

  for (const tx of transactions) {
    const amt = Number(tx.amount);
    const key = `${tx.occurredAt.getFullYear()}-${String(
      tx.occurredAt.getMonth() + 1
    ).padStart(2, "0")}`;
    const entry = monthlyMap.get(key) || {
      month: key,
      income: 0,
      expenses: 0,
      net: 0,
    };

    if (tx.type === "INCOME") {
      totalIncome += amt;
      entry.income += amt;
    } else {
      totalExpenses += amt;
      entry.expenses += amt;
      const cat = tx.category?.name || "Uncategorized";
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + amt);
    }
    entry.net = Number((entry.income - entry.expenses).toFixed(2));
    monthlyMap.set(key, entry);
  }

  const monthlyTrend = Array.from(monthlyMap.values()).slice(-6);
  const categoryBreakdown = Array.from(categoryMap.entries())
    .map(([category, amount]) => ({
      category,
      amount: Number(amount.toFixed(2)),
      sharePercent:
        totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const netCashFlow = Number((totalIncome - totalExpenses).toFixed(2));
  const savingsRatePercent =
    totalIncome > 0
      ? Math.max(0, Math.round((netCashFlow / totalIncome) * 100))
      : 0;
  const avgMonthlyExpense =
    monthlyTrend.length > 0
      ? Number(
          (
            monthlyTrend.reduce((sum, m) => sum + m.expenses, 0) /
            monthlyTrend.length
          ).toFixed(2)
        )
      : 0;

  return NextResponse.json({
    plan: access.plan.name,
    currency: user.currency,
    summary: {
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      netCashFlow,
      savingsRatePercent,
      avgMonthlyExpense,
    },
    monthlyTrend,
    categoryBreakdown,
  });
}
