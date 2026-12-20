import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BudgetsClient } from "@/components/app/budgets-client";

export default async function BudgetsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [budgets, expenses] = await Promise.all([
    prisma.budget.findMany({
      where: { userId: user.id },
      orderBy: [{ year: "desc" }, { month: "desc" }],
    }),
    prisma.transaction.findMany({
      where: { userId: user.id, type: "EXPENSE", status: "COMPLETED" },
      include: { category: true },
    }),
  ]);

  const initialBudgets = budgets.map((b) => {
    const monthExpenses = expenses.filter(
      (tx) =>
        tx.occurredAt.getFullYear() === b.year &&
        tx.occurredAt.getMonth() + 1 === b.month
    );
    const matched = monthExpenses.filter(
      (tx) => tx.category?.name.toLowerCase() === b.name.toLowerCase()
    );
    const autoSpent = (matched.length > 0 ? matched : monthExpenses).reduce(
      (sum, tx) => sum + Number(tx.amount),
      0
    );
    return {
      id: b.id,
      name: b.name,
      amount: Number(b.amount),
      spent: Math.max(Number(b.spent), autoSpent),
      month: b.month,
      year: b.year,
    };
  });

  return (
    <BudgetsClient initialBudgets={initialBudgets} currency={user.currency} />
  );
}
