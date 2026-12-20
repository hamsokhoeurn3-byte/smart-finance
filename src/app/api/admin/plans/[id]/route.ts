import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAdminAudit, requireAdmin } from "@/lib/admin-auth";
import { serializePlan, updatePlanSchema } from "@/lib/plans";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const { id } = await context.params;
  const existing = await prisma.subscriptionPlan.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = updatePlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid plan update." },
      { status: 400 }
    );
  }

  const data = parsed.data;

  const updated = await prisma.$transaction(async (tx) => {
    if (data.isPopular === true) {
      await tx.subscriptionPlan.updateMany({
        where: { isPopular: true, id: { not: id } },
        data: { isPopular: false },
      });
    }

    const plan = await tx.subscriptionPlan.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.monthlyPrice !== undefined ? { monthlyPrice: data.monthlyPrice } : {}),
        ...(data.yearlyPrice !== undefined ? { yearlyPrice: data.yearlyPrice } : {}),
        ...(data.isPopular !== undefined ? { isPopular: data.isPopular } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
        ...(data.maxAccounts !== undefined ? { maxAccounts: data.maxAccounts } : {}),
        ...(data.maxMonthlyBudgets !== undefined
          ? { maxMonthlyBudgets: data.maxMonthlyBudgets }
          : {}),
        ...(data.maxTeamMembers !== undefined
          ? { maxTeamMembers: data.maxTeamMembers }
          : {}),
        ...(data.features !== undefined
          ? { featuresJson: JSON.stringify(data.features) }
          : {}),
        ...(data.entitlements !== undefined
          ? { entitlementsJson: JSON.stringify(data.entitlements) }
          : {}),
      },
      include: {
        _count: {
          select: {
            subscriptions: { where: { status: "ACTIVE" } },
          },
        },
      },
    });

    await recordAdminAudit(
      {
        actorId: admin.id,
        action: "PLAN_UPDATED",
        targetType: "subscription_plan",
        targetId: plan.id,
        summary: `Updated plan "${plan.name}" ($${Number(plan.monthlyPrice)}/mo, $${Number(plan.yearlyPrice)}/yr)`,
        metadata: data,
      },
      tx
    );

    return plan;
  });

  return NextResponse.json({ plan: serializePlan(updated) });
}
