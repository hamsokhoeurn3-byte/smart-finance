import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const role = searchParams.get("role");
  const status = searchParams.get("status");
  const planSlug = (searchParams.get("plan") || "").trim();
  const sort = searchParams.get("sort") || "createdAt_desc";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "15", 10) || 15));

  const where = {
    ...(role === "USER" || role === "ADMIN" ? { role: role as "USER" | "ADMIN" } : {}),
    ...(status === "ACTIVE" || status === "SUSPENDED"
      ? { status: status as "ACTIVE" | "SUSPENDED" }
      : {}),
    ...(planSlug
      ? {
          subscriptions: {
            some: { status: "ACTIVE" as const, plan: { slug: planSlug } },
          },
        }
      : {}),
    ...(q
      ? {
          OR: [{ name: { contains: q } }, { email: { contains: q } }],
        }
      : {}),
  };

  const orderBy =
    sort === "name_asc"
      ? ({ name: "asc" } as const)
      : sort === "name_desc"
        ? ({ name: "desc" } as const)
        : sort === "createdAt_asc"
          ? ({ createdAt: "asc" } as const)
          : ({ createdAt: "desc" } as const);

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        suspendedAt: true,
        currency: true,
        createdAt: true,
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            status: true,
            billingInterval: true,
            expiresAt: true,
            grantType: true,
            plan: { select: { id: true, name: true, slug: true } },
          },
        },
        _count: {
          select: { accounts: true, transactions: true, budgets: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    users: users.map((u) => {
      const primarySub =
        u.subscriptions.find((s) => s.status === "ACTIVE") ??
        u.subscriptions[0] ??
        null;
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        suspendedAt: u.suspendedAt,
        currency: u.currency,
        createdAt: u.createdAt,
        subscriptionId: primarySub?.id ?? null,
        currentPlanId: primarySub?.plan.id ?? null,
        currentPlan: primarySub?.plan.name ?? "None",
        currentPlanSlug: primarySub?.plan.slug ?? null,
        subscriptionStatus: primarySub?.status ?? "NONE",
        billingInterval: primarySub?.billingInterval ?? null,
        subscriptionExpiresAt: primarySub?.expiresAt
          ? primarySub.expiresAt.toISOString()
          : null,
        grantType: primarySub?.grantType ?? null,
        accountCount: u._count.accounts,
        transactionCount: u._count.transactions,
        budgetCount: u._count.budgets,
      };
    }),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
