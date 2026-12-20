import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const [
    users,
    plans,
    subscriptions,
    payments,
    transactions,
  ] = await Promise.all([
    prisma.user.findMany({
      select: { status: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        _count: {
          select: { subscriptions: { where: { status: "ACTIVE" } } },
        },
      },
    }),
    prisma.userSubscription.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.payment.findMany({
      select: { status: true, amount: true, createdAt: true },
    }),
    prisma.transaction.findMany({
      where: { status: "COMPLETED" },
      include: { category: { select: { name: true } } },
      orderBy: { occurredAt: "asc" },
    }),
  ]);

  // 1. User analytics
  const activeUsers = users.filter((u) => u.status === "ACTIVE").length;
  const suspendedUsers = users.filter((u) => u.status === "SUSPENDED").length;
  const usersByMonthMap = new Map<string, number>();
  for (const u of users) {
    const key = `${u.createdAt.getFullYear()}-${String(
      u.createdAt.getMonth() + 1
    ).padStart(2, "0")}`;
    usersByMonthMap.set(key, (usersByMonthMap.get(key) || 0) + 1);
  }

  // 2. Subscription analytics
  const subCountByStatus = Object.fromEntries(
    subscriptions.map((s) => [s.status, s._count._all])
  );

  // 3. Payment analytics — verified revenue strictly from SUCCEEDED payments ONLY
  let succeededCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let verifiedRevenue = 0;
  for (const p of payments) {
    if (p.status === "SUCCEEDED") {
      succeededCount += 1;
      verifiedRevenue += Number(p.amount);
    } else if (p.status === "PENDING") {
      pendingCount += 1;
    } else if (p.status === "FAILED") {
      failedCount += 1;
    }
  }

  // 4. Finance analytics
  let totalIncome = 0;
  let totalExpenses = 0;
  const txMonthlyMap = new Map<
    string,
    { month: string; income: number; expenses: number; count: number }
  >();
  const categoryMap = new Map<string, number>();

  for (const tx of transactions) {
    const amt = Number(tx.amount);
    const key = `${tx.occurredAt.getFullYear()}-${String(
      tx.occurredAt.getMonth() + 1
    ).padStart(2, "0")}`;
    const entry = txMonthlyMap.get(key) || {
      month: key,
      income: 0,
      expenses: 0,
      count: 0,
    };
    entry.count += 1;
    if (tx.type === "INCOME") {
      totalIncome += amt;
      entry.income = Number((entry.income + amt).toFixed(2));
    } else {
      totalExpenses += amt;
      entry.expenses = Number((entry.expenses + amt).toFixed(2));
      const cat = tx.category?.name || "Uncategorized";
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + amt);
    }
    txMonthlyMap.set(key, entry);
  }

  return NextResponse.json({
    calculationPeriod: "All-time recorded database history",
    generatedAt: new Date().toISOString(),
    userAnalytics: {
      totalUsers: users.length,
      activeUsers,
      suspendedUsers,
      newUsersByMonth: Array.from(usersByMonthMap.entries()).map(
        ([month, count]) => ({ month, count })
      ),
    },
    subscriptionAnalytics: {
      usersByPlan: plans.map((p) => ({
        name: p.name,
        slug: p.slug,
        activeUsers: p._count.subscriptions,
      })),
      active: subCountByStatus.ACTIVE || 0,
      pending: subCountByStatus.PENDING_APPROVAL || 0,
      expired: subCountByStatus.EXPIRED || 0,
      cancelled: subCountByStatus.CANCELLED || 0,
    },
    paymentAnalytics: {
      succeededPayments: succeededCount,
      pendingPayments: pendingCount,
      failedPayments: failedCount,
      verifiedRevenue: Number(verifiedRevenue.toFixed(2)),
      note: "Verified revenue includes SUCCEEDED payments only; pending and failed payments are excluded.",
    },
    financeAnalytics: {
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      netCashFlow: Number((totalIncome - totalExpenses).toFixed(2)),
      monthlyTrends: Array.from(txMonthlyMap.values()),
      spendingByCategory: Array.from(categoryMap.entries())
        .map(([category, amount]) => ({
          category,
          amount: Number(amount.toFixed(2)),
        }))
        .sort((a, b) => b.amount - a.amount),
    },
  });
}
