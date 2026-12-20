import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/blog-server";
import { assignUserSubscriptionInTx } from "@/lib/entitlements";

const manualPaymentSchema = z.object({
  userId: z.string().trim().min(1),
  planId: z.string().trim().min(1),
  billingInterval: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  amount: z.coerce.number().min(0).max(999999).finite().optional(),
  providerTxId: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(255).optional(),
  activateSubscription: z.boolean().default(true),
});

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const payments = await prisma.payment.findMany({
    include: {
      user: { select: { id: true, name: true, email: true } },
      plan: { select: { id: true, name: true, slug: true } },
    },
    orderBy: [{ createdAt: "desc" }],
    take: 100,
  });

  return NextResponse.json({
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
  });
}

export async function POST(req: Request) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const body = await req.json().catch(() => ({}));
  const parsed = manualPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid manual payment." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const [targetUser, plan] = await Promise.all([
    prisma.user.findUnique({ where: { id: data.userId } }),
    prisma.subscriptionPlan.findUnique({ where: { id: data.planId } }),
  ]);

  if (!targetUser) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  if (!plan) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  const serverAmount =
    data.amount !== undefined
      ? data.amount
      : data.billingInterval === "YEARLY"
        ? Number(plan.yearlyPrice)
        : Number(plan.monthlyPrice);

  const now = new Date();
  const expiresAt = new Date(now);
  if (data.billingInterval === "YEARLY") {
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);
  } else {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      let subscriptionId: string | null = null;

      if (data.activateSubscription) {
        const sub = await assignUserSubscriptionInTx(tx, {
          userId: targetUser.id,
          planId: plan.id,
          billingInterval: data.billingInterval,
          verifiedPaymentOrAdminApproved: true,
          actorId: admin.id,
          action: "ADMIN_MANUAL_PAYMENT_ACTIVATED",
          reason:
            data.notes ||
            `Manual payment recorded by admin (${admin.email})`,
          expiresAt:
            Number(plan.monthlyPrice) === 0 && Number(plan.yearlyPrice) === 0
              ? null
              : expiresAt,
        });
        subscriptionId = sub.id;
      }

      const payment = await tx.payment.create({
        data: {
          userId: targetUser.id,
          subscriptionId,
          planId: plan.id,
          billingInterval: data.billingInterval,
          amount: serverAmount,
          currency: plan.currency,
          provider: "MANUAL",
          status: data.activateSubscription ? "SUCCEEDED" : "PENDING",
          providerTxId: data.providerTxId || null,
          verifiedAt: data.activateSubscription ? now : null,
          recordedById: admin.id,
          notes:
            data.notes ||
            `Authorized manual payment recorded by ${admin.email}`,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          plan: { select: { id: true, name: true, slug: true } },
        },
      });

      return payment;
    });

    return NextResponse.json(
      { payment: { ...result, amount: Number(result.amount) } },
      { status: 201 }
    );
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A payment with this transaction reference already exists." },
        { status: 409 }
      );
    }
    throw err;
  }
}
