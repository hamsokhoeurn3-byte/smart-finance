import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TransactionsClient } from "@/components/app/transactions-client";

export default async function TransactionsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [items, categories] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId: user.id },
      include: { category: true },
      orderBy: { occurredAt: "desc" },
      take: 100,
    }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <TransactionsClient
      initialItems={items.map((t) => ({
        id: t.id,
        type: t.type,
        amount: Number(t.amount),
        description: t.description,
        occurredAt: t.occurredAt.toISOString(),
        category: t.category
          ? { id: t.category.id, name: t.category.name, type: t.category.type }
          : null,
      }))}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
      }))}
      currency={user.currency}
    />
  );
}
