import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  recordBusinessAudit,
  requireBusinessAccess,
} from "@/lib/business-auth";

const updateBusinessSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  baseCurrency: z.enum(["USD", "KHR"]).optional(),
  defaultExchangeRate: z.coerce.number().finite().min(100).max(50000).optional(),
  khrRoundingUnit: z.coerce
    .number()
    .int()
    .refine((v) => [1, 10, 50, 100, 500].includes(v), {
      message: "KHR rounding unit must be 1, 10, 50, 100, or 500.",
    })
    .optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "business:view");
  if (!auth.ok) return auth.error;

  const [accountsCount, membersCount] = await Promise.all([
    prisma.businessAccount.count({ where: { businessId: auth.business.id } }),
    prisma.businessMember.count({
      where: { businessId: auth.business.id, status: "ACTIVE" },
    }),
  ]);

  return NextResponse.json({
    business: {
      id: auth.business.id,
      name: auth.business.name,
      status: auth.business.status,
      baseCurrency: auth.business.baseCurrency,
      defaultExchangeRate: Number(auth.business.defaultExchangeRate),
      khrRoundingUnit: auth.business.khrRoundingUnit,
      ownerId: auth.business.ownerId,
      role: auth.membership.role,
      permissions: auth.permissions,
      accountCount: accountsCount,
      memberCount: membersCount,
      createdAt: auth.business.createdAt.toISOString(),
      updatedAt: auth.business.updatedAt.toISOString(),
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "business:manage_settings");
  if (!auth.ok) return auth.error;

  const body = await req.json().catch(() => ({}));
  const parsed = updateBusinessSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid business update." },
      { status: 400 }
    );
  }

  if (
    parsed.data.baseCurrency !== undefined &&
    parsed.data.baseCurrency !== auth.business.baseCurrency
  ) {
    const productCount = await prisma.product.count({
      where: { businessId: auth.business.id },
    });
    if (productCount > 0) {
      return NextResponse.json(
        {
          error:
            "Base currency cannot be changed after products or inventory records exist.",
          code: "BASE_CURRENCY_LOCKED",
        },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const biz = await tx.business.update({
      where: { id: auth.business.id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.baseCurrency !== undefined
          ? { baseCurrency: parsed.data.baseCurrency }
          : {}),
        ...(parsed.data.defaultExchangeRate !== undefined
          ? { defaultExchangeRate: parsed.data.defaultExchangeRate }
          : {}),
        ...(parsed.data.khrRoundingUnit !== undefined
          ? { khrRoundingUnit: parsed.data.khrRoundingUnit }
          : {}),
      },
    });

    await recordBusinessAudit(
      {
        businessId: biz.id,
        actorId: auth.user.id,
        action: "BUSINESS_SETTINGS_UPDATED",
        targetType: "business",
        targetId: biz.id,
        summary: `Updated business settings for "${biz.name}"`,
        metadata: {
          previous: {
            name: auth.business.name,
            baseCurrency: auth.business.baseCurrency,
            defaultExchangeRate: Number(auth.business.defaultExchangeRate),
            khrRoundingUnit: auth.business.khrRoundingUnit,
          },
          updated: {
            name: biz.name,
            baseCurrency: biz.baseCurrency,
            defaultExchangeRate: Number(biz.defaultExchangeRate),
            khrRoundingUnit: biz.khrRoundingUnit,
          },
        },
      },
      tx
    );

    return biz;
  });

  return NextResponse.json({
    business: {
      id: updated.id,
      name: updated.name,
      status: updated.status,
      baseCurrency: updated.baseCurrency,
      defaultExchangeRate: Number(updated.defaultExchangeRate),
      khrRoundingUnit: updated.khrRoundingUnit,
      ownerId: updated.ownerId,
      role: auth.membership.role,
      permissions: auth.permissions,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
