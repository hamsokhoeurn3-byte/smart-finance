import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ImplementedFeatureKey =
  | "basicDashboard"
  | "advancedDashboard"
  | "monthlyReports"
  | "csvExport"
  | "advancedAnalytics"
  | "prioritySupport"
  | "businessWorkspace";

export type UpcomingFeatureKey =
  | "savingsGoals"
  | "pdfExcelExport"
  | "teamMembers"
  | "sharedAccounts"
  | "teamExpenseManagement";

export interface PlanEntitlements {
  implemented: Record<ImplementedFeatureKey, boolean>;
  upcoming: Record<UpcomingFeatureKey, boolean>;
}

const DEFAULT_ENTITLEMENTS: PlanEntitlements = {
  implemented: {
    basicDashboard: false,
    advancedDashboard: false,
    monthlyReports: false,
    csvExport: false,
    advancedAnalytics: false,
    prioritySupport: false,
    businessWorkspace: false,
  },
  upcoming: {
    savingsGoals: false,
    pdfExcelExport: false,
    teamMembers: false,
    sharedAccounts: false,
    teamExpenseManagement: false,
  },
};

const FEATURE_MIN_PLAN_LABEL: Record<ImplementedFeatureKey, string> = {
  basicDashboard: "Free",
  advancedDashboard: "Plus",
  monthlyReports: "Plus",
  csvExport: "Plus",
  advancedAnalytics: "Pro",
  prioritySupport: "Pro",
  businessWorkspace: "Business",
};

type DbClient = PrismaClient | Prisma.TransactionClient;

export function parseEntitlements(
  raw: string | null | undefined,
  planSlug?: string | null
): PlanEntitlements {
  const defaultBusinessAccess = planSlug?.toLowerCase() === "business";
  if (!raw) {
    return {
      ...DEFAULT_ENTITLEMENTS,
      implemented: {
        ...DEFAULT_ENTITLEMENTS.implemented,
        businessWorkspace: defaultBusinessAccess,
      },
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PlanEntitlements>;
    const explicitBusinessWorkspace = parsed.implemented?.businessWorkspace;
    return {
      implemented: {
        basicDashboard: Boolean(parsed.implemented?.basicDashboard),
        advancedDashboard: Boolean(parsed.implemented?.advancedDashboard),
        monthlyReports: Boolean(parsed.implemented?.monthlyReports),
        csvExport: Boolean(parsed.implemented?.csvExport),
        advancedAnalytics: Boolean(parsed.implemented?.advancedAnalytics),
        prioritySupport: Boolean(parsed.implemented?.prioritySupport),
        businessWorkspace:
          typeof explicitBusinessWorkspace === "boolean"
            ? explicitBusinessWorkspace
            : defaultBusinessAccess,
      },
      upcoming: {
        savingsGoals: Boolean(parsed.upcoming?.savingsGoals),
        pdfExcelExport: Boolean(parsed.upcoming?.pdfExcelExport),
        teamMembers: Boolean(parsed.upcoming?.teamMembers),
        sharedAccounts: Boolean(parsed.upcoming?.sharedAccounts),
        teamExpenseManagement: Boolean(parsed.upcoming?.teamExpenseManagement),
      },
    };
  } catch {
    return {
      ...DEFAULT_ENTITLEMENTS,
      implemented: {
        ...DEFAULT_ENTITLEMENTS.implemented,
        businessWorkspace: defaultBusinessAccess,
      },
    };
  }
}

export async function lockUserRow(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  await tx.$queryRawUnsafe(
    "SELECT id FROM `user` WHERE id = ? FOR UPDATE",
    userId
  );
}

export async function getActiveSubscription(
  userId: string,
  client: DbClient = prisma,
  now: Date = new Date()
) {
  const activeSub = await client.userSubscription.findFirst({
    where: { userId, status: "ACTIVE" },
    include: { plan: true },
    orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }],
  });

  if (activeSub) {
    if (activeSub.startsAt && activeSub.startsAt.getTime() > now.getTime()) {
      return {
        ok: false as const,
        code: "SUBSCRIPTION_NOT_STARTED" as const,
        status: 403,
        error: "Your subscription has not started yet.",
        subscription: activeSub,
      };
    }

    if (activeSub.expiresAt && activeSub.expiresAt.getTime() <= now.getTime()) {
      return {
        ok: false as const,
        code: "SUBSCRIPTION_EXPIRED" as const,
        status: 403,
        error: "Your subscription has expired. Please renew or upgrade your plan.",
        subscription: activeSub,
      };
    }

    if (!activeSub.plan.isActive) {
      return {
        ok: false as const,
        code: "PLAN_INACTIVE" as const,
        status: 403,
        error: "Your assigned subscription plan is currently inactive.",
        subscription: activeSub,
      };
    }

    return {
      ok: true as const,
      subscription: activeSub,
      plan: activeSub.plan,
      entitlements: parseEntitlements(
        activeSub.plan.entitlementsJson,
        activeSub.plan.slug
      ),
    };
  }

  // No ACTIVE subscription: inspect latest subscription for clear error reason
  const latest = await client.userSubscription.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true },
  });

  if (latest?.status === "PENDING_APPROVAL") {
    return {
      ok: false as const,
      code: "SUBSCRIPTION_PENDING" as const,
      status: 403,
      error:
        "Your subscription is pending payment verification or administrator approval.",
      subscription: null,
    };
  }

  if (latest?.status === "EXPIRED") {
    return {
      ok: false as const,
      code: "SUBSCRIPTION_EXPIRED" as const,
      status: 403,
      error: "Your subscription has expired. Please renew or choose a plan.",
      subscription: null,
    };
  }

  return {
    ok: false as const,
    code: "NO_ACTIVE_SUBSCRIPTION" as const,
    status: 403,
    error: "An active subscription is required to perform this action.",
    subscription: null,
  };
}

export async function requireFeatureAccess(
  userId: string,
  feature: ImplementedFeatureKey,
  client: DbClient = prisma
) {
  const subResult = await getActiveSubscription(userId, client);
  if (!subResult.ok) {
    return {
      allowed: false as const,
      status: subResult.status,
      code: subResult.code,
      error: subResult.error,
      requiredPlan: FEATURE_MIN_PLAN_LABEL[feature],
    };
  }

  if (!subResult.entitlements.implemented[feature]) {
    const requiredPlan = FEATURE_MIN_PLAN_LABEL[feature];
    return {
      allowed: false as const,
      status: 403,
      code: "FEATURE_NOT_IN_PLAN" as const,
      error: `This feature requires the ${requiredPlan} plan or higher. Your current plan is ${subResult.plan.name}.`,
      requiredPlan,
      currentPlan: subResult.plan.name,
    };
  }

  return {
    allowed: true as const,
    subscription: subResult.subscription,
    plan: subResult.plan,
    entitlements: subResult.entitlements,
  };
}

export async function checkAccountLimitInTx(
  tx: Prisma.TransactionClient,
  userId: string
) {
  await lockUserRow(tx, userId);

  const subResult = await getActiveSubscription(userId, tx);
  if (!subResult.ok) {
    return {
      allowed: false as const,
      status: subResult.status,
      code: subResult.code,
      error: subResult.error,
    };
  }

  const limit = subResult.plan.maxAccounts;
  const currentCount = await tx.account.count({ where: { userId } });

  if (limit !== null && currentCount >= limit) {
    return {
      allowed: false as const,
      status: 403,
      code: "ACCOUNT_LIMIT_REACHED" as const,
      currentCount,
      limit,
      planName: subResult.plan.name,
      error: `Account limit reached (${currentCount}/${limit} on the ${subResult.plan.name} plan). Upgrade your plan to add more accounts.`,
    };
  }

  return {
    allowed: true as const,
    currentCount,
    limit,
    plan: subResult.plan,
  };
}

export async function checkMonthlyBudgetLimitInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  month: number,
  year: number
) {
  await lockUserRow(tx, userId);

  const subResult = await getActiveSubscription(userId, tx);
  if (!subResult.ok) {
    return {
      allowed: false as const,
      status: subResult.status,
      code: subResult.code,
      error: subResult.error,
    };
  }

  const limit = subResult.plan.maxMonthlyBudgets;
  // Count ONLY budgets for the target calendar month and year (never historical months)
  const currentCount = await tx.budget.count({
    where: { userId, month, year },
  });

  if (limit !== null && currentCount >= limit) {
    return {
      allowed: false as const,
      status: 403,
      code: "BUDGET_LIMIT_REACHED" as const,
      currentCount,
      limit,
      month,
      year,
      planName: subResult.plan.name,
      error: `Monthly budget limit reached (${currentCount}/${limit} for ${month}/${year} on the ${subResult.plan.name} plan). Upgrade your plan for unlimited monthly budgets.`,
    };
  }

  return {
    allowed: true as const,
    currentCount,
    limit,
    plan: subResult.plan,
  };
}

/**
 * Enforces the single-ACTIVE-subscription policy per user inside an InnoDB transaction.
 * Paid plans cannot be activated unless verifiedPaymentOrAdminApproved === true.
 */
export async function assignUserSubscriptionInTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    planId: string;
    billingInterval?: "MONTHLY" | "YEARLY";
    verifiedPaymentOrAdminApproved: boolean;
    grantType?: "STANDARD" | "PAYMENT_VERIFIED" | "ADMIN_GRANTED";
    actorId?: string | null;
    action: string;
    reason?: string | null;
    startsAt?: Date;
    expiresAt?: Date | null;
  }
) {
  await lockUserRow(tx, params.userId);

  const plan = await tx.subscriptionPlan.findUnique({
    where: { id: params.planId },
  });
  if (!plan || !plan.isActive) {
    throw new Error("Target subscription plan not found or inactive.");
  }

  const isFreePlan =
    Number(plan.monthlyPrice) === 0 && Number(plan.yearlyPrice) === 0;

  if (!isFreePlan && !params.verifiedPaymentOrAdminApproved) {
    throw new Error(
      "Paid subscriptions cannot be activated without verified payment or authorized admin approval."
    );
  }

  const now = new Date();
  const startsAt = params.startsAt ?? now;
  const previousActive = await tx.userSubscription.findFirst({
    where: { userId: params.userId, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
  });

  if (previousActive) {
    await tx.userSubscription.updateMany({
      where: { userId: params.userId, status: "ACTIVE" },
      data: { status: "CANCELLED", cancelledAt: now },
    });
  }

  const resolvedGrantType = isFreePlan
    ? "STANDARD"
    : (params.grantType ?? "PAYMENT_VERIFIED");
  const isPaymentVerified =
    !isFreePlan && resolvedGrantType === "PAYMENT_VERIFIED";

  const created = await tx.userSubscription.create({
    data: {
      userId: params.userId,
      planId: plan.id,
      billingInterval: params.billingInterval ?? "MONTHLY",
      status: "ACTIVE",
      paymentVerified: isPaymentVerified,
      grantType: resolvedGrantType,
      approvedById: !isFreePlan ? (params.actorId ?? null) : null,
      approvedAt: !isFreePlan ? now : null,
      startsAt,
      expiresAt: isFreePlan ? null : (params.expiresAt ?? null),
      notes: params.reason ? params.reason.slice(0, 255) : null,
    },
  });

  await tx.subscriptionHistory.create({
    data: {
      userId: params.userId,
      subscriptionId: created.id,
      fromPlanId: previousActive?.planId ?? null,
      toPlanId: plan.id,
      action: params.action,
      actorId: params.actorId ?? null,
      reason: params.reason ?? null,
    },
  });

  return created;
}
