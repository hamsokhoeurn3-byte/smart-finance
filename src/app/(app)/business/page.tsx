import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireFeatureAccess } from "@/lib/entitlements";
import {
  BUSINESS_ROLE_PERMISSIONS,
  MAX_BUSINESSES_PER_OWNER,
  hasBusinessPermission,
} from "@/lib/business-auth";
import {
  BusinessWorkspaceClient,
  type BusinessAccountItem,
  type BusinessMemberItem,
  type BusinessWorkspaceSummary,
} from "@/components/business/business-workspace-client";

export default async function BusinessWorkspacePage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const ownerEntitlement = await requireFeatureAccess(
    user.id,
    "businessWorkspace"
  );

  let initialBusiness: BusinessWorkspaceSummary | null = null;
  let initialAccounts: BusinessAccountItem[] = [];
  let initialMembers: BusinessMemberItem[] = [];
  let ownedCount = 0;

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

    ownedCount = memberships.filter(
      (m) => m.business.ownerId === user.id
    ).length;

    for (const m of memberships) {
      const check =
        m.business.ownerId === user.id
          ? ownerEntitlement
          : await requireFeatureAccess(m.business.ownerId, "businessWorkspace");
      if (!check.allowed) continue;

      initialBusiness = {
        id: m.business.id,
        name: m.business.name,
        status: m.business.status,
        baseCurrency: m.business.baseCurrency,
        defaultExchangeRate: Number(m.business.defaultExchangeRate),
        khrRoundingUnit: m.business.khrRoundingUnit,
        ownerId: m.business.ownerId,
        role: m.role,
        permissions: BUSINESS_ROLE_PERMISSIONS[m.role],
        createdAt: m.business.createdAt.toISOString(),
      };

      const [rawAccounts, rawMembers] = await Promise.all([
        hasBusinessPermission(m.role, "business:view_accounts")
          ? prisma.businessAccount.findMany({
              where: { businessId: m.business.id },
              orderBy: [{ status: "asc" }, { createdAt: "asc" }],
            })
          : Promise.resolve([]),
        prisma.businessMember.findMany({
          where: { businessId: m.business.id },
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: [{ role: "asc" }, { createdAt: "asc" }],
        }),
      ]);

      initialAccounts = rawAccounts.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        currency: a.currency,
        balance: Number(a.balance),
        status: a.status,
        createdAt: a.createdAt.toISOString(),
      }));

      initialMembers = rawMembers.map((mem) => ({
        id: mem.id,
        userId: mem.userId,
        name: mem.user.name,
        email: mem.user.email,
        role: mem.role,
        status: mem.status,
        permissions: BUSINESS_ROLE_PERMISSIONS[mem.role],
      }));
      break;
    }
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "P2021") {
      return (
        <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          <h1 className="text-lg font-bold">
            Business Workspace Migration Pending
          </h1>
          <p className="mt-2">
            The Phase 1 Business Workspace database tables have not been
            applied to this database yet. Apply migration{" "}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
              20261221041500_add_business_workspace_phase1
            </code>{" "}
            after review to enable Business Workspace.
          </p>
        </div>
      );
    }
    throw err;
  }

  return (
    <BusinessWorkspaceClient
      initialBusiness={initialBusiness}
      initialAccounts={initialAccounts}
      initialMembers={initialMembers}
      canCreateBusiness={
        ownerEntitlement.allowed && ownedCount < MAX_BUSINESSES_PER_OWNER
      }
      ownerEntitlementError={
        ownerEntitlement.allowed ? null : ownerEntitlement.error
      }
    />
  );
}
