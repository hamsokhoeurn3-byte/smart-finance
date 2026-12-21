import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  UsersManagerClient,
  type AdminUserListItem,
} from "@/components/admin/users-manager-client";

export default async function AdminUsersPage() {
  const admin = await getCurrentUser();
  if (!admin) return null;

  const [rawUsers, plans] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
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
        _count: { select: { accounts: true, transactions: true } },
      },
    }),
    prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        monthlyPrice: true,
        yearlyPrice: true,
        isActive: true,
      },
    }),
  ]);

  const initialUsers: AdminUserListItem[] = rawUsers.map((u) => {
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
      createdAt: u.createdAt.toISOString(),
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
    };
  });

  const serializedPlans = plans.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    monthlyPrice: Number(p.monthlyPrice),
    yearlyPrice: Number(p.yearlyPrice),
    isActive: p.isActive,
  }));

  return (
    <UsersManagerClient
      initialUsers={initialUsers}
      plans={serializedPlans}
      currentAdminId={admin.id}
    />
  );
}
