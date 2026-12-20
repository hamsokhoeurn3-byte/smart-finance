import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAdminAudit, requireAdmin } from "@/lib/admin-auth";
import { assignUserSubscriptionInTx, lockUserRow } from "@/lib/entitlements";

const durationPresetSchema = z.enum([
  "1m",
  "3m",
  "6m",
  "12m",
  "custom",
  "no_expiry",
]);

const manageSchema = z.object({
  action: z.enum(["CHANGE_PLAN", "EXTEND", "CANCEL", "REACTIVATE"]),
  userId: z.string().trim().min(1),
  subscriptionId: z.string().trim().min(1).optional(),
  targetPlanId: z.string().trim().min(1).optional(),
  billingInterval: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  activationMethod: z
    .enum(["PAYMENT_VERIFIED", "ADMIN_GRANTED"])
    .default("ADMIN_GRANTED"),
  durationPreset: durationPresetSchema.default("1m"),
  customDays: z.coerce.number().int().min(1).max(3650).optional(),
  startsAt: z.string().trim().optional(),
  reason: z.string().trim().max(255).optional(),
  paymentRef: z.string().trim().max(120).optional(),
  revertToFreeOnCancel: z.boolean().default(true),
});

function computeServerExpiry(
  baseDate: Date,
  preset: z.infer<typeof durationPresetSchema>,
  customDays?: number
): Date | null {
  if (preset === "no_expiry") return null;
  const d = new Date(baseDate.getTime());
  if (preset === "1m") {
    d.setMonth(d.getMonth() + 1);
    return d;
  }
  if (preset === "3m") {
    d.setMonth(d.getMonth() + 3);
    return d;
  }
  if (preset === "6m") {
    d.setMonth(d.getMonth() + 6);
    return d;
  }
  if (preset === "12m") {
    d.setFullYear(d.getFullYear() + 1);
    return d;
  }
  const days = customDays ?? 30;
  d.setDate(d.getDate() + days);
  return d;
}

function computeServerPaymentAmount(
  plan: { monthlyPrice: unknown; yearlyPrice: unknown },
  billingInterval: "MONTHLY" | "YEARLY",
  preset: z.infer<typeof durationPresetSchema>,
  customDays?: number
): number {
  const monthly = Number(plan.monthlyPrice);
  const yearly = Number(plan.yearlyPrice);
  if (monthly === 0 && yearly === 0) return 0;
  if (preset === "12m" || billingInterval === "YEARLY") return yearly;
  if (preset === "6m") return Number((monthly * 6).toFixed(2));
  if (preset === "3m") return Number((monthly * 3).toFixed(2));
  if (preset === "custom" && customDays) {
    return Number(((monthly / 30) * customDays).toFixed(2));
  }
  return monthly;
}

export async function POST(req: Request) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const body = await req.json().catch(() => ({}));
  const parsed = manageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const targetUser = await prisma.user.findUnique({
    where: { id: data.userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!targetUser) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const parsedStart = data.startsAt ? new Date(data.startsAt) : new Date();
  if (Number.isNaN(parsedStart.getTime())) {
    return NextResponse.json({ error: "Invalid start date." }, { status: 400 });
  }

  if (data.durationPreset === "custom" && !data.customDays) {
    return NextResponse.json(
      { error: "customDays is required when using custom duration." },
      { status: 400 }
    );
  }

  const now = new Date();

  try {
    // ACTION 1: CHANGE_PLAN (Upgrade or Downgrade)
    if (data.action === "CHANGE_PLAN") {
      if (!data.targetPlanId) {
        return NextResponse.json(
          { error: "targetPlanId is required." },
          { status: 400 }
        );
      }
      const targetPlan = await prisma.subscriptionPlan.findUnique({
        where: { id: data.targetPlanId },
      });
      if (!targetPlan || !targetPlan.isActive) {
        return NextResponse.json(
          { error: "Selected plan not found or inactive." },
          { status: 404 }
        );
      }

      const isFree =
        Number(targetPlan.monthlyPrice) === 0 &&
        Number(targetPlan.yearlyPrice) === 0;

      if (!isFree && data.activationMethod === "ADMIN_GRANTED") {
        if (!data.reason || data.reason.trim().length < 3) {
          return NextResponse.json(
            {
              error:
                "A reason is required when granting a complimentary subscription.",
            },
            { status: 400 }
          );
        }
      }

      if (
        !isFree &&
        data.activationMethod === "PAYMENT_VERIFIED" &&
        data.durationPreset === "no_expiry"
      ) {
        return NextResponse.json(
          {
            error:
              "Payment-verified subscriptions must have a finite duration.",
          },
          { status: 400 }
        );
      }

      const expiresAt = isFree
        ? null
        : computeServerExpiry(parsedStart, data.durationPreset, data.customDays);

      const result = await prisma.$transaction(async (tx) => {
        await lockUserRow(tx, targetUser.id);

        const prevSub = await tx.userSubscription.findFirst({
          where: { userId: targetUser.id, status: "ACTIVE" },
          include: { plan: true },
          orderBy: { createdAt: "desc" },
        });

        const grantType = isFree
          ? "STANDARD"
          : data.activationMethod === "PAYMENT_VERIFIED"
            ? "PAYMENT_VERIFIED"
            : "ADMIN_GRANTED";

        const created = await assignUserSubscriptionInTx(tx, {
          userId: targetUser.id,
          planId: targetPlan.id,
          billingInterval: data.billingInterval,
          verifiedPaymentOrAdminApproved: true,
          grantType,
          actorId: admin.id,
          action: isFree
            ? "ADMIN_DOWNGRADED_TO_FREE"
            : grantType === "ADMIN_GRANTED"
              ? "ADMIN_GRANTED_COMPLIMENTARY"
              : "ADMIN_UPGRADED_PAYMENT_VERIFIED",
          reason:
            data.reason ||
            `Admin (${admin.email}) changed plan to ${targetPlan.name} (${grantType})`,
          startsAt: parsedStart,
          expiresAt,
        });

        let createdPayment = null;
        // Record a real Payment ONLY for PAYMENT_VERIFIED paid plans (NEVER fake payment for ADMIN_GRANTED or Free)
        if (!isFree && grantType === "PAYMENT_VERIFIED") {
          const amount = computeServerPaymentAmount(
            targetPlan,
            data.billingInterval,
            data.durationPreset,
            data.customDays
          );
          createdPayment = await tx.payment.create({
            data: {
              userId: targetUser.id,
              subscriptionId: created.id,
              planId: targetPlan.id,
              billingInterval: data.billingInterval,
              amount,
              currency: targetPlan.currency,
              provider: "MANUAL",
              status: "SUCCEEDED",
              providerTxId: data.paymentRef || null,
              verifiedAt: now,
              recordedById: admin.id,
              notes:
                data.reason ||
                `Verified manual payment recorded during admin plan change (${admin.email})`,
            },
          });
        }

        await recordAdminAudit(
          {
            actorId: admin.id,
            action: "ADMIN_SUBSCRIPTION_CHANGE_PLAN",
            targetType: "user_subscription",
            targetId: created.id,
            summary: `Changed ${targetUser.email} from ${prevSub?.plan.name ?? "None"} to ${targetPlan.name} (${grantType})`,
            metadata: {
              customerId: targetUser.id,
              previousPlan: prevSub?.plan.name ?? null,
              newPlan: targetPlan.name,
              previousStatus: prevSub?.status ?? null,
              newStatus: created.status,
              actionType: "CHANGE_PLAN",
              paymentHandlingMethod: isFree ? "FREE_STANDARD" : grantType,
              billingInterval: data.billingInterval,
              durationPreset: data.durationPreset,
              startsAt: created.startsAt,
              expiresAt: created.expiresAt,
              paymentId: createdPayment?.id ?? null,
              reason: data.reason || null,
            },
          },
          tx
        );

        const fullSub = await tx.userSubscription.findUnique({
          where: { id: created.id },
          include: {
            user: {
              select: { id: true, name: true, email: true, role: true, status: true },
            },
            plan: {
              select: {
                id: true,
                name: true,
                slug: true,
                monthlyPrice: true,
                yearlyPrice: true,
              },
            },
          },
        });

        return { subscription: fullSub, payment: createdPayment };
      });

      return NextResponse.json(
        {
          subscription: result.subscription,
          payment: result.payment
            ? { ...result.payment, amount: Number(result.payment.amount) }
            : null,
        },
        { status: 201 }
      );
    }

    // ACTION 2: EXTEND
    if (data.action === "EXTEND") {
      if (!data.subscriptionId) {
        return NextResponse.json(
          { error: "subscriptionId is required to extend." },
          { status: 400 }
        );
      }
      if (data.durationPreset === "no_expiry") {
        return NextResponse.json(
          { error: "Select a finite duration to extend a subscription." },
          { status: 400 }
        );
      }
      if (
        data.activationMethod === "ADMIN_GRANTED" &&
        (!data.reason || data.reason.trim().length < 3)
      ) {
        return NextResponse.json(
          { error: "A reason is required for complimentary extension." },
          { status: 400 }
        );
      }

      const extended = await prisma.$transaction(async (tx) => {
        await lockUserRow(tx, targetUser.id);
        const sub = await tx.userSubscription.findFirst({
          where: { id: data.subscriptionId, userId: targetUser.id },
          include: { plan: true },
        });
        if (!sub) return null;

        const baseDate =
          sub.expiresAt && sub.expiresAt.getTime() > now.getTime()
            ? sub.expiresAt
            : now;
        const nextExpiry = computeServerExpiry(
          baseDate,
          data.durationPreset,
          data.customDays
        );

        const updated = await tx.userSubscription.update({
          where: { id: sub.id },
          data: {
            status: "ACTIVE",
            expiresAt: nextExpiry,
            approvedById: admin.id,
            approvedAt: now,
            paymentVerified:
              data.activationMethod === "PAYMENT_VERIFIED"
                ? true
                : sub.paymentVerified,
          },
          include: {
            user: {
              select: { id: true, name: true, email: true, role: true, status: true },
            },
            plan: {
              select: { id: true, name: true, slug: true, monthlyPrice: true, yearlyPrice: true },
            },
          },
        });

        let payment = null;
        if (data.activationMethod === "PAYMENT_VERIFIED") {
          const amount = computeServerPaymentAmount(
            sub.plan,
            sub.billingInterval,
            data.durationPreset,
            data.customDays
          );
          if (amount > 0) {
            payment = await tx.payment.create({
              data: {
                userId: targetUser.id,
                subscriptionId: sub.id,
                planId: sub.planId,
                billingInterval: sub.billingInterval,
                amount,
                currency: sub.plan.currency,
                provider: "MANUAL",
                status: "SUCCEEDED",
                providerTxId: data.paymentRef || null,
                verifiedAt: now,
                recordedById: admin.id,
                notes:
                  data.reason ||
                  `Verified payment for subscription extension (${data.durationPreset})`,
              },
            });
          }
        }

        await tx.subscriptionHistory.create({
          data: {
            userId: targetUser.id,
            subscriptionId: sub.id,
            fromPlanId: sub.planId,
            toPlanId: sub.planId,
            action: "ADMIN_EXTENDED_SUBSCRIPTION",
            actorId: admin.id,
            reason:
              data.reason ||
              `Extended ${sub.plan.name} by ${data.durationPreset} (${data.activationMethod})`,
          },
        });

        await recordAdminAudit(
          {
            actorId: admin.id,
            action: "ADMIN_SUBSCRIPTION_EXTEND",
            targetType: "user_subscription",
            targetId: sub.id,
            summary: `Extended ${targetUser.email}'s ${sub.plan.name} subscription by ${data.durationPreset}`,
            metadata: {
              customerId: targetUser.id,
              previousPlan: sub.plan.name,
              newPlan: sub.plan.name,
              previousStatus: sub.status,
              newStatus: updated.status,
              previousExpiresAt: sub.expiresAt,
              newExpiresAt: nextExpiry,
              actionType: "EXTEND",
              paymentHandlingMethod: data.activationMethod,
              paymentId: payment?.id ?? null,
              reason: data.reason || null,
            },
          },
          tx
        );

        return updated;
      });

      if (!extended) {
        return NextResponse.json(
          { error: "Subscription not found." },
          { status: 404 }
        );
      }

      return NextResponse.json({ subscription: extended });
    }

    // ACTION 3: CANCEL
    if (data.action === "CANCEL") {
      if (!data.subscriptionId) {
        return NextResponse.json(
          { error: "subscriptionId is required to cancel." },
          { status: 400 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        await lockUserRow(tx, targetUser.id);
        const sub = await tx.userSubscription.findFirst({
          where: { id: data.subscriptionId, userId: targetUser.id },
          include: { plan: true },
        });
        if (!sub) return null;

        await tx.userSubscription.update({
          where: { id: sub.id },
          data: { status: "CANCELLED", cancelledAt: now },
        });

        await tx.payment.updateMany({
          where: { subscriptionId: sub.id, status: "PENDING" },
          data: {
            status: "FAILED",
            recordedById: admin.id,
            notes: "Cancelled by administrator",
          },
        });

        await tx.subscriptionHistory.create({
          data: {
            userId: targetUser.id,
            subscriptionId: sub.id,
            fromPlanId: sub.planId,
            action: "ADMIN_CANCELLED_SUBSCRIPTION",
            actorId: admin.id,
            reason:
              data.reason ||
              `Cancelled ${sub.plan.name} by administrator (${admin.email})`,
          },
        });

        let fallbackFree = null;
        if (
          data.revertToFreeOnCancel &&
          sub.status === "ACTIVE" &&
          sub.plan.slug !== "free"
        ) {
          const freePlan = await tx.subscriptionPlan.findUnique({
            where: { slug: "free" },
          });
          if (freePlan) {
            fallbackFree = await assignUserSubscriptionInTx(tx, {
              userId: targetUser.id,
              planId: freePlan.id,
              billingInterval: "MONTHLY",
              verifiedPaymentOrAdminApproved: false,
              grantType: "STANDARD",
              actorId: admin.id,
              action: "ADMIN_REVERTED_TO_FREE",
              reason:
                data.reason || "Reverted to Free plan after cancellation",
            });
          }
        }

        await recordAdminAudit(
          {
            actorId: admin.id,
            action: "ADMIN_SUBSCRIPTION_CANCEL",
            targetType: "user_subscription",
            targetId: sub.id,
            summary: `Cancelled ${targetUser.email}'s ${sub.plan.name} subscription`,
            metadata: {
              customerId: targetUser.id,
              previousPlan: sub.plan.name,
              newPlan: fallbackFree ? "Free" : null,
              previousStatus: sub.status,
              newStatus: "CANCELLED",
              actionType: "CANCEL",
              paymentHandlingMethod: "NONE",
              reason: data.reason || null,
            },
          },
          tx
        );

        return { cancelledId: sub.id, fallbackFreeId: fallbackFree?.id ?? null };
      });

      if (!result) {
        return NextResponse.json(
          { error: "Subscription not found." },
          { status: 404 }
        );
      }

      return NextResponse.json({ ok: true, ...result });
    }

    // ACTION 4: REACTIVATE (eligible EXPIRED or CANCELLED subscription)
    if (!data.subscriptionId) {
      return NextResponse.json(
        { error: "subscriptionId is required to reactivate." },
        { status: 400 }
      );
    }

    const reactivated = await prisma.$transaction(async (tx) => {
      await lockUserRow(tx, targetUser.id);
      const sub = await tx.userSubscription.findFirst({
        where: { id: data.subscriptionId, userId: targetUser.id },
        include: { plan: true },
      });
      if (!sub) return { ok: false as const, status: 404, error: "Subscription not found." };
      const isDateExpired = Boolean(
        sub.expiresAt && sub.expiresAt.getTime() <= now.getTime()
      );
      if (sub.status === "ACTIVE" && !isDateExpired) {
        return {
          ok: false as const,
          status: 400,
          error: "Subscription is already ACTIVE.",
        };
      }

      const isFree =
        Number(sub.plan.monthlyPrice) === 0 && Number(sub.plan.yearlyPrice) === 0;
      if (!isFree && data.activationMethod === "ADMIN_GRANTED" && (!data.reason || data.reason.trim().length < 3)) {
        return {
          ok: false as const,
          status: 400,
          error: "A reason is required for complimentary reactivation.",
        };
      }

      const grantType = isFree
        ? "STANDARD"
        : data.activationMethod === "PAYMENT_VERIFIED"
          ? "PAYMENT_VERIFIED"
          : "ADMIN_GRANTED";

      const expiresAt = isFree
        ? null
        : computeServerExpiry(parsedStart, data.durationPreset, data.customDays);

      const created = await assignUserSubscriptionInTx(tx, {
        userId: targetUser.id,
        planId: sub.planId,
        billingInterval: data.billingInterval,
        verifiedPaymentOrAdminApproved: true,
        grantType,
        actorId: admin.id,
        action: "ADMIN_REACTIVATED_SUBSCRIPTION",
        reason:
          data.reason ||
          `Reactivated ${sub.plan.name} by admin (${admin.email})`,
        startsAt: parsedStart,
        expiresAt,
      });

      if (!isFree && grantType === "PAYMENT_VERIFIED") {
        const amount = computeServerPaymentAmount(
          sub.plan,
          data.billingInterval,
          data.durationPreset,
          data.customDays
        );
        await tx.payment.create({
          data: {
            userId: targetUser.id,
            subscriptionId: created.id,
            planId: sub.planId,
            billingInterval: data.billingInterval,
            amount,
            currency: sub.plan.currency,
            provider: "MANUAL",
            status: "SUCCEEDED",
            providerTxId: data.paymentRef || null,
            verifiedAt: now,
            recordedById: admin.id,
            notes: data.reason || `Verified payment for reactivation`,
          },
        });
      }

      await recordAdminAudit(
        {
          actorId: admin.id,
          action: "ADMIN_SUBSCRIPTION_REACTIVATE",
          targetType: "user_subscription",
          targetId: created.id,
          summary: `Reactivated ${targetUser.email} on ${sub.plan.name} (${grantType})`,
          metadata: {
            customerId: targetUser.id,
            previousPlan: sub.plan.name,
            newPlan: sub.plan.name,
            previousStatus: sub.status,
            newStatus: created.status,
            actionType: "REACTIVATE",
            paymentHandlingMethod: isFree ? "FREE_STANDARD" : grantType,
            reason: data.reason || null,
          },
        },
        tx
      );

      return { ok: true as const, subscription: created };
    });

    if (!reactivated.ok) {
      return NextResponse.json(
        { error: reactivated.error },
        { status: reactivated.status }
      );
    }

    return NextResponse.json({ subscription: reactivated.subscription });
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Duplicate payment reference ID." },
        { status: 409 }
      );
    }
    throw err;
  }
}
