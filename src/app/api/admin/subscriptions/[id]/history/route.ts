import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const sub = await prisma.userSubscription.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  if (!sub) {
    return NextResponse.json(
      { error: "Subscription not found." },
      { status: 404 }
    );
  }

  const [history, plans] = await Promise.all([
    prisma.subscriptionHistory.findMany({
      where: { userId: sub.userId },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.subscriptionPlan.findMany({
      select: { id: true, name: true },
    }),
  ]);

  const planNameById = Object.fromEntries(plans.map((p) => [p.id, p.name]));

  return NextResponse.json({
    user: sub.user,
    history: history.map((h) => ({
      id: h.id,
      action: h.action,
      fromPlan: h.fromPlanId ? planNameById[h.fromPlanId] || h.fromPlanId : null,
      toPlan: h.toPlanId ? planNameById[h.toPlanId] || h.toPlanId : null,
      actorId: h.actorId,
      reason: h.reason,
      createdAt: h.createdAt,
    })),
  });
}
