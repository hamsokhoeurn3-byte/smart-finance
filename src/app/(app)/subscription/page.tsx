import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveSubscription } from "@/lib/entitlements";
import { SubscriptionClient } from "@/components/app/subscription-client";

export default async function SubscriptionPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [activeResult, pendingRows, accountsCount, monthlyBudgetsCount, historyRows] =
    await Promise.all([
      getActiveSubscription(user.id),
      prisma.userSubscription.findMany({
        where: { userId: user.id, status: "PENDING_APPROVAL" },
        include: {
          plan: { select: { name: true, slug: true } },
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.account.count({ where: { userId: user.id } }),
      prisma.budget.count({
        where: { userId: user.id, month: currentMonth, year: currentYear },
      }),
      prisma.subscriptionHistory.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
    ]);

  const activePlan = activeResult.ok
    ? {
        id: activeResult.subscription.id,
        planName: activeResult.plan.name,
        planSlug: activeResult.plan.slug,
        status: activeResult.subscription.status,
        billingInterval: activeResult.subscription.billingInterval,
        startsAt: activeResult.subscription.startsAt
          ? activeResult.subscription.startsAt.toISOString()
          : null,
        expiresAt: activeResult.subscription.expiresAt
          ? activeResult.subscription.expiresAt.toISOString()
          : null,
        monthlyPrice: Number(activeResult.plan.monthlyPrice),
        yearlyPrice: Number(activeResult.plan.yearlyPrice),
      }
    : null;

  const monthLabel = now.toLocaleString("en-US", {
    month: "short",
    year: "numeric",
  });

  return (
    <SubscriptionClient
      activePlan={activePlan}
      pendingRequests={pendingRows.map((r) => ({
        id: r.id,
        planName: r.plan.name,
        planSlug: r.plan.slug,
        billingInterval: r.billingInterval,
        createdAt: r.createdAt.toISOString(),
        paymentAmount: r.payments[0] ? Number(r.payments[0].amount) : null,
        paymentStatus: r.payments[0]?.status ?? null,
      }))}
      usage={{
        accountsCount,
        maxAccounts: activeResult.ok ? activeResult.plan.maxAccounts : 1,
        monthlyBudgetsCount,
        maxMonthlyBudgets: activeResult.ok
          ? activeResult.plan.maxMonthlyBudgets
          : 3,
        monthLabel,
      }}
      history={historyRows.map((h) => ({
        id: h.id,
        action: h.action,
        reason: h.reason,
        createdAt: h.createdAt.toISOString(),
      }))}
    />
  );
}
