import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const userId = (searchParams.get("userId") || "").trim();
  const type = searchParams.get("type");
  const categoryId = (searchParams.get("categoryId") || "").trim();
  const q = (searchParams.get("q") || "").trim();
  const from = (searchParams.get("from") || "").trim();
  const to = (searchParams.get("to") || "").trim();

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) {
    const d = new Date(from);
    if (!Number.isNaN(d.getTime())) dateFilter.gte = d;
  }
  if (to) {
    const d = new Date(to);
    if (!Number.isNaN(d.getTime())) {
      d.setHours(23, 59, 59, 999);
      dateFilter.lte = d;
    }
  }

  const txWhere = {
    ...(userId ? { userId } : {}),
    ...(type === "INCOME" || type === "EXPENSE"
      ? { type: type as "INCOME" | "EXPENSE" }
      : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(dateFilter.gte || dateFilter.lte ? { occurredAt: dateFilter } : {}),
    ...(q
      ? {
          OR: [
            { description: { contains: q } },
            { user: { name: { contains: q } } },
            { user: { email: { contains: q } } },
          ],
        }
      : {}),
  };

  const [
    totalAccounts,
    totalBudgets,
    filteredTransactions,
    allAccounts,
    allBudgets,
    categories,
  ] = await Promise.all([
    prisma.account.count({ where: userId ? { userId } : undefined }),
    prisma.budget.count({ where: userId ? { userId } : undefined }),
    prisma.transaction.findMany({
      where: txWhere,
      include: {
        user: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true, type: true } },
      },
      orderBy: { occurredAt: "desc" },
      take: 100,
    }),
    prisma.account.findMany({
      where: userId ? { userId } : undefined,
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.budget.findMany({
      where: userId ? { userId } : undefined,
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: [{ year: "desc" }, { month: "desc" }],
      take: 100,
    }),
    prisma.category.findMany({
      include: { _count: { select: { transactions: true } } },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    }),
  ]);

  let totalIncome = 0;
  let totalExpenses = 0;
  const spendingByCategory = new Map<string, number>();

  for (const tx of filteredTransactions) {
    if (tx.status !== "COMPLETED") continue;
    const amt = Number(tx.amount);
    if (tx.type === "INCOME") {
      totalIncome += amt;
    } else {
      totalExpenses += amt;
      const cat = tx.category?.name || "Uncategorized";
      spendingByCategory.set(cat, (spendingByCategory.get(cat) || 0) + amt);
    }
  }

  return NextResponse.json({
    summary: {
      totalAccounts,
      totalTransactions: filteredTransactions.length,
      totalBudgets,
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      netCashFlow: Number((totalIncome - totalExpenses).toFixed(2)),
    },
    spendingByCategory: Array.from(spendingByCategory.entries())
      .map(([name, amount]) => ({ name, amount: Number(amount.toFixed(2)) }))
      .sort((a, b) => b.amount - a.amount),
    transactions: filteredTransactions.map((t) => ({
      ...t,
      amount: Number(t.amount),
    })),
    accounts: allAccounts.map((a) => ({ ...a, balance: Number(a.balance) })),
    budgets: allBudgets.map((b) => ({
      ...b,
      amount: Number(b.amount),
      spent: Number(b.spent),
    })),
    categories,
  });
}
