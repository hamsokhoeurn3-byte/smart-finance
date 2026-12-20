import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/blog-server";
import { createPlanSchema, serializePlan } from "@/lib/plans";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const [plans, subscriptions, payments, history, users] = await Promise.all([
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
        user: { select: { id: true, name: true, email: true } },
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
      orderBy: [{ createdAt: "desc" }],
      take: 100,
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
      select: { id: true, name: true, email: true, role: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return NextResponse.json({
    plans: plans.map(serializePlan),
    subscriptions,
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    history,
    users,
  });
}

export async function POST(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const parsed = createPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid plan payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const existing = await prisma.subscriptionPlan.findFirst({
    where: { OR: [{ slug: data.slug }, { name: data.name }] },
  });
  if (existing) {
    return NextResponse.json(
      { error: "A plan with this slug or name already exists." },
      { status: 409 }
    );
  }

  const defaultEntitlements = {
    implemented: {
      basicDashboard: true,
      advancedDashboard: false,
      monthlyReports: false,
      csvExport: false,
      advancedAnalytics: false,
      prioritySupport: false,
    },
    upcoming: {
      savingsGoals: false,
      pdfExcelExport: false,
      teamMembers: false,
      sharedAccounts: false,
      teamExpenseManagement: false,
    },
  };

  const created = await prisma.$transaction(async (tx) => {
    if (data.isPopular) {
      await tx.subscriptionPlan.updateMany({
        where: { isPopular: true },
        data: { isPopular: false },
      });
    }
    return tx.subscriptionPlan.create({
      data: {
        slug: data.slug,
        name: data.name,
        description: data.description,
        monthlyPrice: data.monthlyPrice,
        yearlyPrice: data.yearlyPrice,
        isPopular: data.isPopular,
        isActive: data.isActive,
        sortOrder: data.sortOrder,
        maxAccounts: data.maxAccounts ?? null,
        maxMonthlyBudgets: data.maxMonthlyBudgets ?? null,
        maxTeamMembers: data.maxTeamMembers ?? 0,
        featuresJson: JSON.stringify(data.features),
        entitlementsJson: JSON.stringify(data.entitlements ?? defaultEntitlements),
      },
      include: {
        _count: {
          select: {
            subscriptions: { where: { status: "ACTIVE" } },
          },
        },
      },
    });
  });

  return NextResponse.json({ plan: serializePlan(created) }, { status: 201 });
}
