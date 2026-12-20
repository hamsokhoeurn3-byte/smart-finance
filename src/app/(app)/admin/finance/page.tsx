import { prisma } from "@/lib/prisma";
import { FinanceManagerClient } from "@/components/admin/finance-manager-client";

export default async function AdminFinancePage() {
  const [transactions, accounts, budgets, categories, users] =
    await Promise.all([
      prisma.transaction.findMany({
        include: {
          user: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
        },
        orderBy: { occurredAt: "desc" },
        take: 100,
      }),
      prisma.account.findMany({
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.budget.findMany({
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        take: 100,
      }),
      prisma.category.findMany({
        include: { _count: { select: { transactions: true } } },
        orderBy: [{ type: "asc" }, { name: "asc" }],
      }),
      prisma.user.findMany({
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" },
        take: 100,
      }),
    ]);

  let totalIncome = 0;
  let totalExpenses = 0;
  for (const t of transactions) {
    if (t.status !== "COMPLETED") continue;
    if (t.type === "INCOME") totalIncome += Number(t.amount);
    else totalExpenses += Number(t.amount);
  }

  return (
    <FinanceManagerClient
      initialSummary={{
        totalAccounts: accounts.length,
        totalTransactions: transactions.length,
        totalBudgets: budgets.length,
        totalIncome: Number(totalIncome.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        netCashFlow: Number((totalIncome - totalExpenses).toFixed(2)),
      }}
      initialTransactions={transactions.map((t) => ({
        id: t.id,
        type: t.type,
        amount: Number(t.amount),
        description: t.description,
        occurredAt: t.occurredAt.toISOString(),
        user: t.user,
        category: t.category,
      }))}
      initialAccounts={accounts.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        balance: Number(a.balance),
        currency: a.currency,
        user: a.user,
      }))}
      initialBudgets={budgets.map((b) => ({
        id: b.id,
        name: b.name,
        amount: Number(b.amount),
        spent: Number(b.spent),
        month: b.month,
        year: b.year,
        user: b.user,
      }))}
      initialCategories={categories}
      users={users}
    />
  );
}
