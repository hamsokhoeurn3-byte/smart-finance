import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const planSlug = (searchParams.get("plan") || "").trim();
  const status = (searchParams.get("status") || "").trim();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "15", 10) || 15));

  const validStatuses = ["ACTIVE", "PENDING_APPROVAL", "EXPIRED", "CANCELLED"];

  const where = {
    ...(validStatuses.includes(status)
      ? { status: status as "ACTIVE" | "PENDING_APPROVAL" | "EXPIRED" | "CANCELLED" }
      : {}),
    ...(planSlug ? { plan: { slug: planSlug } } : {}),
    ...(q
      ? {
          user: {
            OR: [{ name: { contains: q } }, { email: { contains: q } }],
          },
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.userSubscription.count({ where }),
    prisma.userSubscription.findMany({
      where,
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
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    subscriptions: rows.map((s) => ({
      id: s.id,
      billingInterval: s.billingInterval,
      status: s.status,
      paymentVerified: s.paymentVerified,
      grantType: s.grantType,
      approvedById: s.approvedById,
      approvedAt: s.approvedAt,
      startsAt: s.startsAt,
      expiresAt: s.expiresAt,
      cancelledAt: s.cancelledAt,
      notes: s.notes,
      createdAt: s.createdAt,
      user: s.user,
      plan: {
        ...s.plan,
        monthlyPrice: Number(s.plan.monthlyPrice),
        yearlyPrice: Number(s.plan.yearlyPrice),
      },
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
