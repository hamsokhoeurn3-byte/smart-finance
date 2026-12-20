import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assignUserSubscriptionInTx, lockUserRow } from "@/lib/entitlements";

const checkoutSchema = z.object({
  planSlug: z.string().trim().min(1).max(60).optional(),
  planId: z.string().trim().min(1).max(191).optional(),
  billingInterval: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
  notes: z.string().trim().max(255).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to proceed with checkout." },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.planSlug && !parsed.data.planId)) {
    return NextResponse.json(
      { error: "Please select a valid subscription plan." },
      { status: 400 }
    );
  }

  const plan = await prisma.subscriptionPlan.findFirst({
    where: parsed.data.planId
      ? { id: parsed.data.planId, isActive: true }
      : { slug: parsed.data.planSlug, isActive: true },
  });

  if (!plan) {
    return NextResponse.json(
      { error: "Selected subscription plan was not found or is inactive." },
      { status: 404 }
    );
  }

  const isFreePlan =
    Number(plan.monthlyPrice) === 0 && Number(plan.yearlyPrice) === 0;

  // Free plan activates immediately with no Payment record
  if (isFreePlan) {
    const subscription = await prisma.$transaction((tx) =>
      assignUserSubscriptionInTx(tx, {
        userId: user.id,
        planId: plan.id,
        billingInterval: parsed.data.billingInterval,
        verifiedPaymentOrAdminApproved: false,
        actorId: user.id,
        action: "CHECKOUT_SWITCH_FREE",
        reason: "User selected Free plan",
      })
    );

    return NextResponse.json(
      {
        mode: "FREE_ACTIVATED",
        subscription,
        payment: null,
        message: "Free plan is now active on your account.",
      },
      { status: 201 }
    );
  }

  // Server-calculated authoritative price (never trust frontend price)
  const amount =
    parsed.data.billingInterval === "YEARLY"
      ? Number(plan.yearlyPrice)
      : Number(plan.monthlyPrice);

  const result = await prisma.$transaction(async (tx) => {
    await lockUserRow(tx, user.id);

    // 1. Idempotency key check
    if (parsed.data.idempotencyKey) {
      const existingByKey = await tx.payment.findUnique({
        where: { idempotencyKey: parsed.data.idempotencyKey },
        include: { subscription: true, plan: true },
      });
      if (existingByKey && existingByKey.userId === user.id) {
        return { reused: true, payment: existingByKey, subscription: existingByKey.subscription };
      }
    }

    // 2. Reuse existing PENDING payment for the same (userId, planId, billingInterval)
    const existingPending = await tx.payment.findFirst({
      where: {
        userId: user.id,
        planId: plan.id,
        billingInterval: parsed.data.billingInterval,
        status: "PENDING",
      },
      include: { subscription: true, plan: true },
      orderBy: { createdAt: "desc" },
    });
    if (existingPending) {
      return { reused: true, payment: existingPending, subscription: existingPending.subscription };
    }

    // 3. Create PENDING_APPROVAL subscription + PENDING payment (NEVER activates paid plan)
    const subscription = await tx.userSubscription.create({
      data: {
        userId: user.id,
        planId: plan.id,
        billingInterval: parsed.data.billingInterval,
        status: "PENDING_APPROVAL",
        paymentVerified: false,
        notes: parsed.data.notes || "Pending payment verification / admin approval",
      },
    });

    const payment = await tx.payment.create({
      data: {
        userId: user.id,
        subscriptionId: subscription.id,
        planId: plan.id,
        billingInterval: parsed.data.billingInterval,
        amount,
        currency: plan.currency,
        provider: "MANUAL",
        status: "PENDING",
        idempotencyKey: parsed.data.idempotencyKey || null,
        notes: parsed.data.notes || "Checkout submitted — awaiting verified payment or admin approval",
      },
    });

    await tx.subscriptionHistory.create({
      data: {
        userId: user.id,
        subscriptionId: subscription.id,
        toPlanId: plan.id,
        action: "CHECKOUT_PENDING",
        actorId: user.id,
        reason: `Pending ${plan.name} (${parsed.data.billingInterval}) checkout — $${amount.toFixed(2)}`,
      },
    });

    return { reused: false, payment, subscription };
  });

  return NextResponse.json(
    {
      mode: "PENDING_PAYMENT",
      reused: result.reused,
      subscription: result.subscription,
      payment: {
        ...result.payment,
        amount: Number(result.payment.amount),
      },
      message: result.reused
        ? `You already have a pending checkout for ${plan.name} (${parsed.data.billingInterval.toLowerCase()}). Your current plan remains unchanged until payment is verified or approved by an administrator.`
        : `Pending checkout created for ${plan.name} (${parsed.data.billingInterval.toLowerCase()}). Paid features will unlock only after verified payment or administrator approval.`,
    },
    { status: result.reused ? 200 : 201 }
  );
}
