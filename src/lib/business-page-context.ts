import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireFeatureAccess } from "@/lib/entitlements";
import {
  BUSINESS_ROLE_PERMISSIONS,
  type BusinessPermission,
} from "@/lib/business-auth";
import type { Business, BusinessMember } from "@prisma/client";

export type ActiveBusinessContext =
  | {
      ok: true;
      user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;
      business: Business;
      membership: BusinessMember;
      permissions: readonly BusinessPermission[];
    }
  | {
      ok: false;
      reason: "UNAUTHENTICATED" | "NO_BUSINESS" | "MIGRATION_PENDING";
    };

export async function getActiveBusinessContext(): Promise<ActiveBusinessContext> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "UNAUTHENTICATED" };

  try {
    const memberships = await prisma.businessMember.findMany({
      where: {
        userId: user.id,
        status: "ACTIVE",
        business: { status: "ACTIVE" },
      },
      include: { business: true },
      orderBy: { createdAt: "asc" },
    });

    for (const m of memberships) {
      const check = await requireFeatureAccess(
        m.business.ownerId,
        "businessWorkspace"
      );
      if (!check.allowed) continue;
      return {
        ok: true,
        user,
        business: m.business,
        membership: m,
        permissions: BUSINESS_ROLE_PERMISSIONS[m.role],
      };
    }

    return { ok: false, reason: "NO_BUSINESS" };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "P2021") {
      return { ok: false, reason: "MIGRATION_PENDING" };
    }
    throw err;
  }
}
