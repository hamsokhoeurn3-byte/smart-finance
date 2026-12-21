import { NextResponse } from "next/server";
import type { BusinessMemberRole, Prisma, PrismaClient } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireFeatureAccess } from "@/lib/entitlements";

export const MAX_BUSINESSES_PER_OWNER = 1;

export type BusinessPermission =
  | "business:view"
  | "business:manage_settings"
  | "business:view_accounts"
  | "business:manage_accounts"
  | "business:view_members"
  | "business:manage_members"
  | "business:view_audit"
  | "products:view"
  | "products:view_costs"
  | "products:manage"
  | "inventory:view"
  | "inventory:adjust";

export const BUSINESS_ROLE_PERMISSIONS: Record<
  BusinessMemberRole,
  readonly BusinessPermission[]
> = {
  OWNER: [
    "business:view",
    "business:manage_settings",
    "business:view_accounts",
    "business:manage_accounts",
    "business:view_members",
    "business:manage_members",
    "business:view_audit",
    "products:view",
    "products:view_costs",
    "products:manage",
    "inventory:view",
    "inventory:adjust",
  ],
  MANAGER: [
    "business:view",
    "business:manage_settings",
    "business:view_accounts",
    "business:manage_accounts",
    "business:view_members",
    "business:view_audit",
    "products:view",
    "products:view_costs",
    "products:manage",
    "inventory:view",
    "inventory:adjust",
  ],
  CASHIER: [
    "business:view",
    "business:view_accounts",
    "business:view_members",
    "products:view",
  ],
  STOCK_CLERK: [
    "business:view",
    "business:view_members",
    "products:view",
    "inventory:view",
    "inventory:adjust",
  ],
};

export function hasBusinessPermission(
  role: BusinessMemberRole,
  permission: BusinessPermission
): boolean {
  return BUSINESS_ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

const SENSITIVE_KEY_RE =
  /(pass|secret|token|cookie|authorization|apikey|api_key|credential|hash)/i;

function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_RE.test(k)
        ? "[REDACTED]"
        : redactSensitive(v, depth + 1);
    }
    return out;
  }
  return value;
}

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function recordBusinessAudit(
  entry: {
    businessId: string;
    actorId: string | null;
    action: string;
    targetType: string;
    targetId?: string | null;
    summary: string;
    metadata?: Record<string, unknown>;
  },
  client: DbClient = prisma
) {
  const safeMeta = entry.metadata
    ? JSON.stringify(redactSensitive(entry.metadata))
    : null;

  return client.businessAuditLog.create({
    data: {
      businessId: entry.businessId,
      actorId: entry.actorId,
      action: entry.action.slice(0, 80),
      targetType: entry.targetType.slice(0, 50),
      targetId: entry.targetId ? entry.targetId.slice(0, 191) : null,
      summary: entry.summary.slice(0, 255),
      metadataJson: safeMeta,
    },
  });
}

/**
 * Centralized server-side authorization for every Business Workspace route.
 * 1. Verifies authenticated active user (never trusts client userId).
 * 2. Verifies active BusinessMember record for (businessId, user.id).
 * 3. Verifies Business exists and is ACTIVE.
 * 4. Verifies the Business OWNER holds an active Business-plan subscription
 *    (employees inherit the owner's eligible Business subscription).
 * 5. Verifies the member's role grants the required business permission.
 */
export async function requireBusinessAccess(
  businessId: string,
  requiredPermission: BusinessPermission
) {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false as const,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const trimmedId = (businessId || "").trim();
  if (!trimmedId) {
    return {
      ok: false as const,
      error: NextResponse.json(
        { error: "Business ID is required." },
        { status: 400 }
      ),
    };
  }

  const membership = await prisma.businessMember.findUnique({
    where: {
      businessId_userId: {
        businessId: trimmedId,
        userId: user.id,
      },
    },
    include: {
      business: true,
    },
  });

  if (!membership || membership.status !== "ACTIVE") {
    return {
      ok: false as const,
      error: NextResponse.json(
        {
          error: "You do not have active access to this business workspace.",
          code: "BUSINESS_ACCESS_DENIED",
        },
        { status: 403 }
      ),
    };
  }

  if (membership.business.status !== "ACTIVE") {
    return {
      ok: false as const,
      error: NextResponse.json(
        {
          error: "This business workspace is currently inactive or suspended.",
          code: "BUSINESS_INACTIVE",
        },
        { status: 403 }
      ),
    };
  }

  // Employees inherit the Business Owner's active Business-plan subscription.
  const entitlement = await requireFeatureAccess(
    membership.business.ownerId,
    "businessWorkspace"
  );
  if (!entitlement.allowed) {
    return {
      ok: false as const,
      error: NextResponse.json(
        {
          error:
            membership.business.ownerId === user.id
              ? entitlement.error
              : "This business workspace is unavailable because the business owner's Business subscription is inactive or expired.",
          code: entitlement.code,
          requiredPlan: "Business",
        },
        { status: entitlement.status }
      ),
    };
  }

  if (!hasBusinessPermission(membership.role, requiredPermission)) {
    return {
      ok: false as const,
      error: NextResponse.json(
        {
          error: `Your role (${membership.role}) does not have permission for this action (${requiredPermission}).`,
          code: "INSUFFICIENT_BUSINESS_PERMISSION",
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true as const,
    user,
    business: membership.business,
    membership,
    permissions: BUSINESS_ROLE_PERMISSIONS[membership.role],
  };
}
