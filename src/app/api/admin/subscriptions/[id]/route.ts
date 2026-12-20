import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAdminAudit, requireAdmin } from "@/lib/admin-auth";
import { assignUserSubscriptionInTx, lockUserRow } from "@/lib/entitlements";

const actionSchema = z.object({
  action: z.enum(["APPROVE", "CANCEL", "CHANGE_PLAN"]),
  targetPlanId: z.string().trim().min(1).optional(),
  billingInterval: z.enum(["MONTHLY", "YEARLY"]).optional(),
  reason: z.string().trim().max(255).optional(),
});

function computeExpiry(interval: "MONTHLY" | "YEARLY", from: Date): Date {
  const d = new Date(from);
  if (interval === "YEARLY") {
    d.setFullYear(d.getFullYear() + 1);
  } else {
    d.setMonth(d.getMonth() + 1);
  }
  return d;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const { id } = await context.params;
  const existing = await prisma.userSubscription.findUnique({
    where: { id },
    include: { plan: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Subscription record not found." },
      { status: 404 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const now = new Date();

  if (parsed.data.action === "APPROVE") {
    const updated = await prisma.$transaction(async (tx) => {
      await lockUserRow(tx, existing.userId);

      const previousActive = await tx.userSubscription.findFirst({
        where: {
          userId: existing.userId,
          status: "ACTIVE",
          id: { not: id },
        },
      });

      await tx.userSubscription.updateMany({
        where: {
          userId: existing.userId,
          status: "ACTIVE",
          id: { not: id },
        },
        data: { status: "CANCELLED", cancelledAt: now },
      });

      const isFree =
        Number(existing.plan.monthlyPrice) === 0 &&
        Number(existing.plan.yearlyPrice) === 0;
      const expiresAt = isFree
        ? null
        : computeExpiry(existing.billingInterval, now);

      const approved = await tx.userSubscription.update({
        where: { id },
        data: {
          status: "ACTIVE",
          paymentVerified: !isFree,
          approvedById: admin.id,
          approvedAt: now,
          startsAt: now,
          expiresAt,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          plan: { select: { id: true, name: true, slug: true } },
        },
      });

      // Mark any linked PENDING payment as SUCCEEDED
      await tx.payment.updateMany({
        where: { subscriptionId: id, status: "PENDING" },
        data: {
          status: "SUCCEEDED",
          verifiedAt: now,
          recordedById: admin.id,
        },
      });

      await tx.subscriptionHistory.create({
        data: {
          userId: existing.userId,
          subscriptionId: id,
          fromPlanId: previousActive?.planId ?? null,
          toPlanId: existing.planId,
          action: "ADMIN_APPROVED",
          actorId: admin.id,
          reason:
            parsed.data.reason ||
            `Approved by administrator (${admin.email})`,
        },
      });

      await recordAdminAudit(
        {
          actorId: admin.id,
          action: "SUBSCRIPTION_APPROVED",
          targetType: "user_subscription",
          targetId: id,
          summary: `Approved subscription ${id} (${existing.plan.name})`,
        },
        tx
      );

      return approved;
    });

    return NextResponse.json({ subscription: updated });
  }

  if (parsed.data.action === "CHANGE_PLAN") {
    if (!parsed.data.targetPlanId) {
      return NextResponse.json(
        { error: "targetPlanId is required for CHANGE_PLAN." },
        { status: 400 }
      );
    }

    const targetPlan = await prisma.subscriptionPlan.findUnique({
      where: { id: parsed.data.targetPlanId },
    });
    if (!targetPlan) {
      return NextResponse.json({ error: "Target plan not found." }, { status: 404 });
    }

    const interval = parsed.data.billingInterval ?? existing.billingInterval;
    const isFree =
      Number(targetPlan.monthlyPrice) === 0 &&
      Number(targetPlan.yearlyPrice) === 0;

    const changed = await prisma.$transaction(async (tx) => {
      const sub = await assignUserSubscriptionInTx(tx, {
        userId: existing.userId,
        planId: targetPlan.id,
        billingInterval: interval,
        verifiedPaymentOrAdminApproved: true,
        actorId: admin.id,
        action: "ADMIN_CHANGED_PLAN",
        reason:
          parsed.data.reason ||
          `Plan changed to ${targetPlan.name} by admin (${admin.email})`,
        expiresAt: isFree ? null : computeExpiry(interval, now),
      });

      return tx.userSubscription.findUnique({
        where: { id: sub.id },
        include: {
          user: { select: { id: true, name: true, email: true } },
          plan: { select: { id: true, name: true, slug: true } },
        },
      });
    });

    return NextResponse.json({ subscription: changed });
  }

  // CANCEL
  const cancelled = await prisma.$transaction(async (tx) => {
    await lockUserRow(tx, existing.userId);

    const sub = await tx.userSubscription.update({
      where: { id },
      data: { status: "CANCELLED", cancelledAt: now },
      include: {
        user: { select: { id: true, name: true, email: true } },
        plan: { select: { id: true, name: true, slug: true } },
      },
    });

    await tx.payment.updateMany({
      where: { subscriptionId: id, status: "PENDING" },
      data: {
        status: "FAILED",
        recordedById: admin.id,
        notes: "Subscription cancelled by administrator",
      },
    });

    await tx.subscriptionHistory.create({
      data: {
        userId: existing.userId,
        subscriptionId: id,
        fromPlanId: existing.planId,
        action: "ADMIN_CANCELLED",
        actorId: admin.id,
        reason:
          parsed.data.reason || `Cancelled by administrator (${admin.email})`,
      },
    });

    return sub;
  });

  return NextResponse.json({ subscription: cancelled });
}
