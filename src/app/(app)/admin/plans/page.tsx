import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializePlan } from "@/lib/plans";
import {
  PlansManagerClient,
  type AdminHistoryItem,
  type AdminPaymentItem,
  type AdminSubscriptionItem,
} from "@/components/admin/plans-manager-client";

export default async function AdminPlansPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const [rawPlans, rawSubs, rawPayments, rawHistory, users] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      include: {
        _count: {
          select: {
            subscriptions: { where: { status: "ACTIVE" } },
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { monthlyPrice: "asc" }],
    }),
    prisma.userSubscription.findMany({
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        plan: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 15,
    }),
    prisma.payment.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
        plan: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 100,
    }),
    prisma.subscriptionHistory.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 50,
    }),
    prisma.user.findMany({
      select: { id: true, name: true, email: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const initialPlans = rawPlans.map(serializePlan);
  const initialSubscriptions: AdminSubscriptionItem[] = rawSubs.map((s) => ({
    id: s.id,
    billingInterval: s.billingInterval,
    status: s.status,
    paymentVerified: s.paymentVerified,
    grantType: s.grantType,
    startsAt: s.startsAt ? s.startsAt.toISOString() : null,
    expiresAt: s.expiresAt ? s.expiresAt.toISOString() : null,
    createdAt: s.createdAt.toISOString(),
    user: s.user,
    plan: s.plan,
  }));
  const initialPayments: AdminPaymentItem[] = rawPayments.map((p) => ({
    id: p.id,
    billingInterval: p.billingInterval,
    amount: Number(p.amount),
    currency: p.currency,
    provider: p.provider,
    status: p.status,
    providerTxId: p.providerTxId,
    notes: p.notes,
    createdAt: p.createdAt.toISOString(),
    user: p.user,
    plan: p.plan,
  }));
  const initialHistory: AdminHistoryItem[] = rawHistory.map((h) => ({
    id: h.id,
    action: h.action,
    reason: h.reason,
    createdAt: h.createdAt.toISOString(),
    user: h.user,
  }));

  return (
    <PlansManagerClient
      initialPlans={initialPlans}
      initialSubscriptions={initialSubscriptions}
      initialPayments={initialPayments}
      initialHistory={initialHistory}
      users={users}
    />
  );
}
