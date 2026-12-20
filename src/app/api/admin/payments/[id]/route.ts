import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAdminAudit, requireAdmin } from "@/lib/admin-auth";
import { lockUserRow } from "@/lib/entitlements";

const patchPaymentSchema = z.object({
  status: z.enum(["SUCCEEDED", "FAILED", "REFUNDED"]),
  providerTxId: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(255).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const parsed = patchPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payment status update." },
      { status: 400 }
    );
  }

  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    // Lock payment row for idempotent processing (never activate twice for the same payment)
    await tx.$queryRawUnsafe("SELECT id FROM `Payment` WHERE id = ? FOR UPDATE", id);

    const payment = await tx.payment.findUnique({
      where: { id },
      include: { plan: true },
    });
    if (!payment) {
      return { ok: false as const, status: 404, error: "Payment not found." };
    }

    if (payment.status === "SUCCEEDED" && parsed.data.status === "SUCCEEDED") {
      // Idempotent no-op: do not activate twice
      const existing = await tx.payment.findUnique({
        where: { id },
        include: {
          user: { select: { id: true, name: true, email: true } },
          plan: { select: { id: true, name: true, slug: true } },
        },
      });
      return { ok: true as const, idempotent: true, payment: existing! };
    }

    await lockUserRow(tx, payment.userId);

    const updatedPayment = await tx.payment.update({
      where: { id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.providerTxId !== undefined
          ? { providerTxId: parsed.data.providerTxId || null }
          : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        verifiedAt: parsed.data.status === "SUCCEEDED" ? now : payment.verifiedAt,
        recordedById: admin.id,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        plan: { select: { id: true, name: true, slug: true } },
      },
    });

    if (parsed.data.status === "SUCCEEDED") {
      const previousActive = await tx.userSubscription.findFirst({
        where: {
          userId: payment.userId,
          status: "ACTIVE",
          ...(payment.subscriptionId ? { id: { not: payment.subscriptionId } } : {}),
        },
      });

      await tx.userSubscription.updateMany({
        where: {
          userId: payment.userId,
          status: "ACTIVE",
          ...(payment.subscriptionId ? { id: { not: payment.subscriptionId } } : {}),
        },
        data: { status: "CANCELLED", cancelledAt: now },
      });

      const expiresAt = new Date(now);
      if (payment.billingInterval === "YEARLY") {
        expiresAt.setFullYear(expiresAt.getFullYear() + 1);
      } else {
        expiresAt.setMonth(expiresAt.getMonth() + 1);
      }

      let activatedSubId = payment.subscriptionId;
      if (payment.subscriptionId) {
        await tx.userSubscription.update({
          where: { id: payment.subscriptionId },
          data: {
            status: "ACTIVE",
            paymentVerified: true,
            approvedById: admin.id,
            approvedAt: now,
            startsAt: now,
            expiresAt,
          },
        });
      } else {
        const createdSub = await tx.userSubscription.create({
          data: {
            userId: payment.userId,
            planId: payment.planId,
            billingInterval: payment.billingInterval,
            status: "ACTIVE",
            paymentVerified: true,
            approvedById: admin.id,
            approvedAt: now,
            startsAt: now,
            expiresAt,
          },
        });
        activatedSubId = createdSub.id;
        await tx.payment.update({
          where: { id },
          data: { subscriptionId: createdSub.id },
        });
      }

      await tx.subscriptionHistory.create({
        data: {
          userId: payment.userId,
          subscriptionId: activatedSubId,
          fromPlanId: previousActive?.planId ?? null,
          toPlanId: payment.planId,
          action: "PAYMENT_VERIFIED_ACTIVATED",
          actorId: admin.id,
          reason: `Payment ${id} verified by ${admin.email}`,
        },
      });
    } else if (parsed.data.status === "FAILED" && payment.subscriptionId) {
      // Failed payment NEVER activates paid plan; cancel pending subscription if still pending
      await tx.userSubscription.updateMany({
        where: { id: payment.subscriptionId, status: "PENDING_APPROVAL" },
        data: { status: "CANCELLED", cancelledAt: now },
      });
      await tx.subscriptionHistory.create({
        data: {
          userId: payment.userId,
          subscriptionId: payment.subscriptionId,
          toPlanId: payment.planId,
          action: "PAYMENT_FAILED",
          actorId: admin.id,
          reason: parsed.data.notes || `Payment ${id} marked FAILED`,
        },
      });
    }

    await recordAdminAudit(
      {
        actorId: admin.id,
        action: `PAYMENT_${parsed.data.status}`,
        targetType: "payment",
        targetId: id,
        summary: `Marked payment ${id} as ${parsed.data.status} ($${Number(updatedPayment.amount).toFixed(2)})`,
      },
      tx
    );

    return { ok: true as const, idempotent: false, payment: updatedPayment };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    idempotent: result.idempotent,
    payment: { ...result.payment, amount: Number(result.payment.amount) },
  });
}
