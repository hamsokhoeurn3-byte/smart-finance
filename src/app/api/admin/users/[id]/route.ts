import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, updateAdminManagedUser } from "@/lib/admin-auth";

const patchUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  currency: z
    .enum(["USD", "EUR", "GBP", "KHR", "JPY", "SGD", "THB"])
    .optional(),
  role: z.enum(["USER", "ADMIN"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  reason: z.string().trim().max(255).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      suspendedAt: true,
      currency: true,
      createdAt: true,
      updatedAt: true,
      subscriptions: {
        include: { plan: { select: { id: true, name: true, slug: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      accounts: { orderBy: { createdAt: "desc" } },
      budgets: { orderBy: [{ year: "desc" }, { month: "desc" }], take: 20 },
      transactions: {
        include: { category: { select: { name: true } } },
        orderBy: { occurredAt: "desc" },
        take: 25,
      },
      payments: {
        include: { plan: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const totals = await prisma.transaction.groupBy({
    by: ["type"],
    where: { userId: id, status: "COMPLETED" },
    _sum: { amount: true },
  });
  const totalIncome = Number(
    totals.find((t) => t.type === "INCOME")?._sum.amount || 0
  );
  const totalExpenses = Number(
    totals.find((t) => t.type === "EXPENSE")?._sum.amount || 0
  );

  return NextResponse.json({
    user: {
      ...user,
      accounts: user.accounts.map((a) => ({ ...a, balance: Number(a.balance) })),
      budgets: user.budgets.map((b) => ({
        ...b,
        amount: Number(b.amount),
        spent: Number(b.spent),
      })),
      transactions: user.transactions.map((t) => ({
        ...t,
        amount: Number(t.amount),
      })),
      payments: user.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    },
    financialSummary: {
      totalIncome,
      totalExpenses,
      netCashFlow: Number((totalIncome - totalExpenses).toFixed(2)),
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid user update." },
      { status: 400 }
    );
  }

  const result = await updateAdminManagedUser({
    actorId: admin.id,
    targetUserId: id,
    ...parsed.data,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status }
    );
  }

  return NextResponse.json({ user: result.user });
}
