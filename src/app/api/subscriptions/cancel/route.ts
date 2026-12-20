import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assignUserSubscriptionInTx, lockUserRow } from "@/lib/entitlements";

const cancelSchema = z.object({
  subscriptionId: z.string().trim().min(1).optional(),
  reason: z.string().trim().max(255).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cancellation request." }, { status: 400 });
  }

  const result = await prisma.$transaction(async (tx) => {
    await lockUserRow(tx, user.id);

    const target = parsed.data.subscriptionId
      ? await tx.userSubscription.findFirst({
          where: { id: parsed.data.subscriptionId, userId: user.id },
          include: { plan: true },
        })
      : await tx.userSubscription.findFirst({
          where: { userId: user.id, status: "ACTIVE" },
          include: { plan: true },
          orderBy: { createdAt: "desc" },
        });

    if (!target) {
      return { ok: false as const, status: 404, error: "Subscription not found." };
    }

    // If cancelling a PENDING_APPROVAL request, cancel it + mark any PENDING payments FAILED
    if (target.status === "PENDING_APPROVAL") {
      const now = new Date();
      await tx.userSubscription.update({
        where: { id: target.id },
        data: { status: "CANCELLED", cancelledAt: now },
      });
      await tx.payment.updateMany({
        where: { subscriptionId: target.id, status: "PENDING" },
        data: { status: "FAILED", notes: "Cancelled by user before payment verification" },
      });
      await tx.subscriptionHistory.create({
        data: {
          userId: user.id,
          subscriptionId: target.id,
          fromPlanId: target.planId,
          action: "USER_CANCELLED_PENDING",
          actorId: user.id,
          reason: parsed.data.reason || "User cancelled pending upgrade request",
        },
      });
      return {
        ok: true as const,
        message: "Pending upgrade request cancelled.",
      };
    }

    if (target.plan.slug === "free") {
      return {
        ok: false as const,
        status: 400,
        error: "You are already on the Free plan.",
      };
    }

    // Cancelling an ACTIVE paid subscription reverts the user cleanly to Free without deleting any user data
    const freePlan = await tx.subscriptionPlan.findUnique({
      where: { slug: "free" },
    });
    if (!freePlan) {
      return {
        ok: false as const,
        status: 500,
        error: "Free plan is not configured.",
      };
    }

    await assignUserSubscriptionInTx(tx, {
      userId: user.id,
      planId: freePlan.id,
      billingInterval: "MONTHLY",
      verifiedPaymentOrAdminApproved: false,
      actorId: user.id,
      action: "USER_CANCELLED_TO_FREE",
      reason:
        parsed.data.reason ||
        `User cancelled ${target.plan.name} subscription and returned to Free`,
    });

    return {
      ok: true as const,
      message:
        "Subscription cancelled. Your account has returned to the Free plan and all existing records are preserved.",
    };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, message: result.message });
}
