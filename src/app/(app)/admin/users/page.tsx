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
          where: { status: { in: ["ACTIVE", "PENDING_APPROVAL"] } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            status: true,
            plan: { select: { name: true, slug: true } },
          },
        },
        _count: { select: { accounts: true, transactions: true } },
      },
    }),
    prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true },
    }),
  ]);

  const initialUsers: AdminUserListItem[] = rawUsers.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    createdAt: u.createdAt.toISOString(),
    currentPlan: u.subscriptions[0]?.plan.name ?? "None",
    currentPlanSlug: u.subscriptions[0]?.plan.slug ?? null,
    subscriptionStatus: u.subscriptions[0]?.status ?? "NONE",
    accountCount: u._count.accounts,
    transactionCount: u._count.transactions,
  }));

  return (
    <UsersManagerClient
      initialUsers={initialUsers}
      plans={plans}
      currentAdminId={admin.id}
    />
  );
}
