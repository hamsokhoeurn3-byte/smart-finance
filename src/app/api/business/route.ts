import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lockUserRow, requireFeatureAccess } from "@/lib/entitlements";
import {
  BUSINESS_ROLE_PERMISSIONS,
  MAX_BUSINESSES_PER_OWNER,
  recordBusinessAudit,
} from "@/lib/business-auth";

const createBusinessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters.")
    .max(120),
  baseCurrency: z.enum(["USD", "KHR"]).default("USD"),
  defaultExchangeRate: z.coerce
    .number()
    .finite()
    .min(100, "Exchange rate must be at least 100 KHR per USD.")
    .max(50000, "Exchange rate seems unrealistically high.")
    .default(4100),
  khrRoundingUnit: z.coerce
    .number()
    .int()
    .refine((v) => [1, 10, 50, 100, 500].includes(v), {
      message: "KHR rounding unit must be 1, 10, 50, 100, or 500.",
    })
    .default(100),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [memberships, ownerEntitlement] = await Promise.all([
    prisma.businessMember.findMany({
      where: { userId: user.id, status: "ACTIVE", business: { status: "ACTIVE" } },
      include: {
        business: {
          include: {
            _count: { select: { accounts: true, members: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    requireFeatureAccess(user.id, "businessWorkspace"),
  ]);

  // Filter memberships to those whose business owner currently has an active Business subscription
  const accessible = [];
  for (const m of memberships) {
    const ownerCheck =
      m.business.ownerId === user.id
        ? ownerEntitlement
        : await requireFeatureAccess(m.business.ownerId, "businessWorkspace");
    if (!ownerCheck.allowed) continue;
    accessible.push({
      id: m.business.id,
      name: m.business.name,
      status: m.business.status,
      baseCurrency: m.business.baseCurrency,
      defaultExchangeRate: Number(m.business.defaultExchangeRate),
      khrRoundingUnit: m.business.khrRoundingUnit,
      ownerId: m.business.ownerId,
      role: m.role,
      permissions: BUSINESS_ROLE_PERMISSIONS[m.role],
      accountCount: m.business._count.accounts,
      memberCount: m.business._count.members,
      createdAt: m.business.createdAt.toISOString(),
    });
  }

  const ownedCount = memberships.filter((m) => m.business.ownerId === user.id).length;

  return NextResponse.json({
    businesses: accessible,
    canCreateBusiness:
      ownerEntitlement.allowed && ownedCount < MAX_BUSINESSES_PER_OWNER,
    ownerEntitlement: ownerEntitlement.allowed
      ? { allowed: true, planName: ownerEntitlement.plan.name }
      : {
          allowed: false,
          code: ownerEntitlement.code,
          error: ownerEntitlement.error,
          requiredPlan: "Business",
        },
    maxBusinessesPerOwner: MAX_BUSINESSES_PER_OWNER,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = createBusinessSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid business details." },
      { status: 400 }
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    // Serialize concurrent creation requests for the same owner
    await lockUserRow(tx, user.id);

    const entitlement = await requireFeatureAccess(
      user.id,
      "businessWorkspace",
      tx
    );
    if (!entitlement.allowed) {
      return {
        ok: false as const,
        status: entitlement.status,
        body: {
          error: entitlement.error,
          code: entitlement.code,
          requiredPlan: "Business",
        },
      };
    }

    const ownedCount = await tx.business.count({
      where: { ownerId: user.id },
    });
    if (ownedCount >= MAX_BUSINESSES_PER_OWNER) {
      return {
        ok: false as const,
        status: 403,
        body: {
          error: `Business limit reached (${ownedCount}/${MAX_BUSINESSES_PER_OWNER} business workspace allowed per owner).`,
          code: "BUSINESS_LIMIT_REACHED",
        },
      };
    }

    const business = await tx.business.create({
      data: {
        ownerId: user.id,
        name: parsed.data.name,
        status: "ACTIVE",
        baseCurrency: parsed.data.baseCurrency,
        defaultExchangeRate: parsed.data.defaultExchangeRate,
        khrRoundingUnit: parsed.data.khrRoundingUnit,
      },
    });

    const membership = await tx.businessMember.create({
      data: {
        businessId: business.id,
        userId: user.id,
        role: "OWNER",
        status: "ACTIVE",
      },
    });

    await recordBusinessAudit(
      {
        businessId: business.id,
        actorId: user.id,
        action: "BUSINESS_CREATED",
        targetType: "business",
        targetId: business.id,
        summary: `Created business workspace "${business.name}"`,
        metadata: {
          baseCurrency: business.baseCurrency,
          defaultExchangeRate: Number(business.defaultExchangeRate),
          khrRoundingUnit: business.khrRoundingUnit,
        },
      },
      tx
    );

    return { ok: true as const, business, membership };
  });

  if (!result.ok) {
    return NextResponse.json(result.body, { status: result.status });
  }

  return NextResponse.json(
    {
      business: {
        id: result.business.id,
        name: result.business.name,
        status: result.business.status,
        baseCurrency: result.business.baseCurrency,
        defaultExchangeRate: Number(result.business.defaultExchangeRate),
        khrRoundingUnit: result.business.khrRoundingUnit,
        ownerId: result.business.ownerId,
        role: result.membership.role,
        permissions: BUSINESS_ROLE_PERMISSIONS[result.membership.role],
        createdAt: result.business.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
