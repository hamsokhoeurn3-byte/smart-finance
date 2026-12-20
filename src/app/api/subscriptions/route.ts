import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSubscriptionSchema } from "@/lib/plans";
import { assignUserSubscriptionInTx, lockUserRow } from "@/lib/entitlements";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to choose a plan." },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = createSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid subscription selection." },
      { status: 400 }
    );
  }

  const plan = await prisma.subscriptionPlan.findFirst({
    where: { id: parsed.data.planId, isActive: true },
  });
  if (!plan) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  const isFreePlan =
    Number(plan.monthlyPrice) === 0 && Number(plan.yearlyPrice) === 0;

  if (isFreePlan) {
    const subscription = await prisma.$transaction((tx) =>
      assignUserSubscriptionInTx(tx, {
        userId: user.id,
        planId: plan.id,
        billingInterval: parsed.data.billingInterval,
        verifiedPaymentOrAdminApproved: false,
        actorId: user.id,
        action: "SWITCH_TO_FREE",
        reason: "User switched to Free plan",
      })
    );

    return NextResponse.json(
      {
        subscription,
        message: "Free plan activated for your account.",
      },
      { status: 201 }
    );
  }

  // Paid plans MUST NOT activate without verified payment or administrator approval.
  // Keep user's current ACTIVE plan intact and prevent duplicate pending requests.
  const subscription = await prisma.$transaction(async (tx) => {
    await lockUserRow(tx, user.id);

    const existingPending = await tx.userSubscription.findFirst({
      where: {
        userId: user.id,
        planId: plan.id,
        billingInterval: parsed.data.billingInterval,
        status: "PENDING_APPROVAL",
      },
      include: { plan: { select: { name: true, slug: true } } },
    });
    if (existingPending) {
      return existingPending;
    }

    const created = await tx.userSubscription.create({
      data: {
        userId: user.id,
        planId: plan.id,
        billingInterval: parsed.data.billingInterval,
        status: "PENDING_APPROVAL",
        paymentVerified: false,
        notes: parsed.data.notes || null,
      },
      include: { plan: { select: { name: true, slug: true } } },
    });

    await tx.subscriptionHistory.create({
      data: {
        userId: user.id,
        subscriptionId: created.id,
        toPlanId: plan.id,
        action: "REQUEST_PAID_UPGRADE",
        actorId: user.id,
        reason: `Requested ${plan.name} (${parsed.data.billingInterval}) — pending verification/approval`,
      },
    });

    return created;
  });

  return NextResponse.json(
    {
      subscription,
      message: `Your upgrade request for ${plan.name} (${parsed.data.billingInterval.toLowerCase()}) has been submitted and is pending payment verification or administrator approval.`,
    },
    { status: 201 }
  );
}
