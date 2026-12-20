import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    totalAccounts,
    totalTransactions,
    totalBudgets,
    activeSubscriptions,
    pendingSubscriptions,
    totalPayments,
    pendingPayments,
    verifiedRevenueAgg,
    publishedBlogPosts,
    plans,
    recentUsers,
    recentTransactions,
    recentSubscriptions,
    recentAuditLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.account.count(),
    prisma.transaction.count(),
    prisma.budget.count(),
    prisma.userSubscription.count({ where: { status: "ACTIVE" } }),
    prisma.userSubscription.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.payment.count(),
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.payment.aggregate({
      where: { status: "SUCCEEDED" },
      _sum: { amount: true },
    }),
    prisma.blogPost.count({ where: { status: "PUBLISHED" } }),
    prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        _count: {
          select: {
            subscriptions: { where: { status: "ACTIVE" } },
          },
        },
      },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.transaction.findMany({
      orderBy: { occurredAt: "desc" },
      take: 6,
      include: {
        user: { select: { id: true, name: true, email: true } },
        category: { select: { name: true } },
      },
    }),
    prisma.userSubscription.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        user: { select: { id: true, name: true, email: true } },
        plan: { select: { name: true, slug: true } },
      },
    }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return NextResponse.json({
    stats: {
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalAccounts,
      totalTransactions,
      totalBudgets,
      activeSubscriptions,
      pendingSubscriptions,
      totalPayments,
      pendingPayments,
      verifiedRevenue: Number(verifiedRevenueAgg._sum.amount || 0),
      publishedBlogPosts,
    },
    planDistribution: plans.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      activeUsers: p._count.subscriptions,
    })),
    recentUsers,
    recentTransactions: recentTransactions.map((t) => ({
      ...t,
      amount: Number(t.amount),
    })),
    recentSubscriptions,
    recentAuditLogs,
  });
}
