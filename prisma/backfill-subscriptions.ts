import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const PLAN_DEFAULTS = [
  {
    slug: "free",
    maxAccounts: 1,
    maxMonthlyBudgets: 3,
    maxTeamMembers: 0,
    entitlements: {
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
    },
  },
  {
    slug: "plus",
    maxAccounts: 5,
    maxMonthlyBudgets: null,
    maxTeamMembers: 0,
    entitlements: {
      implemented: {
        basicDashboard: true,
        advancedDashboard: true,
        monthlyReports: true,
        csvExport: true,
        advancedAnalytics: false,
        prioritySupport: false,
      },
      upcoming: {
        savingsGoals: true,
        pdfExcelExport: false,
        teamMembers: false,
        sharedAccounts: false,
        teamExpenseManagement: false,
      },
    },
  },
  {
    slug: "pro",
    maxAccounts: null,
    maxMonthlyBudgets: null,
    maxTeamMembers: 0,
    entitlements: {
      implemented: {
        basicDashboard: true,
        advancedDashboard: true,
        monthlyReports: true,
        csvExport: true,
        advancedAnalytics: true,
        prioritySupport: true,
      },
      upcoming: {
        savingsGoals: true,
        pdfExcelExport: true,
        teamMembers: false,
        sharedAccounts: false,
        teamExpenseManagement: false,
      },
    },
  },
  {
    slug: "business",
    maxAccounts: null,
    maxMonthlyBudgets: null,
    maxTeamMembers: 10,
    entitlements: {
      implemented: {
        basicDashboard: true,
        advancedDashboard: true,
        monthlyReports: true,
        csvExport: true,
        advancedAnalytics: true,
        prioritySupport: true,
      },
      upcoming: {
        savingsGoals: true,
        pdfExcelExport: true,
        teamMembers: true,
        sharedAccounts: true,
        teamExpenseManagement: true,
      },
    },
  },
];

async function runBackfill() {
  // 1. Populate limits & entitlements ONLY where entitlementsJson IS NULL
  let plansUpdated = 0;
  for (const cfg of PLAN_DEFAULTS) {
    const res = await prisma.subscriptionPlan.updateMany({
      where: { slug: cfg.slug, entitlementsJson: null },
      data: {
        maxAccounts: cfg.maxAccounts,
        maxMonthlyBudgets: cfg.maxMonthlyBudgets,
        maxTeamMembers: cfg.maxTeamMembers,
        entitlementsJson: JSON.stringify(cfg.entitlements),
      },
    });
    plansUpdated += res.count;
  }

  // 2. Backfill existing users without any subscription inside an InnoDB transaction
  const freePlan = await prisma.subscriptionPlan.findUnique({
    where: { slug: "free" },
  });
  if (!freePlan) {
    throw new Error("Free subscription plan (slug='free') not found.");
  }

  const users = await prisma.user.findMany({ select: { id: true, email: true } });
  let usersBackfilled = 0;

  for (const u of users) {
    const didInsert = await prisma.$transaction(async (tx) => {
      // Lock user row in InnoDB to prevent duplicate concurrent backfill
      await tx.$queryRawUnsafe("SELECT id FROM `user` WHERE id = ? FOR UPDATE", u.id);

      const existingCount = await tx.userSubscription.count({
        where: { userId: u.id },
      });
      if (existingCount > 0) {
        return false;
      }

      const sub = await tx.userSubscription.create({
        data: {
          userId: u.id,
          planId: freePlan.id,
          billingInterval: "MONTHLY",
          status: "ACTIVE",
          paymentVerified: false,
          startsAt: new Date(),
          expiresAt: null,
        },
      });

      await tx.subscriptionHistory.create({
        data: {
          userId: u.id,
          subscriptionId: sub.id,
          toPlanId: freePlan.id,
          action: "BACKFILL_DEFAULT_FREE",
          reason: "Initial default Free subscription assigned to existing user",
        },
      });

      return true;
    });

    if (didInsert) usersBackfilled += 1;
  }

  console.log(
    JSON.stringify({ plansUpdated, usersBackfilled }, null, 2)
  );
}

runBackfill()
  .catch((err) => {
    console.error("BACKFILL FAILED:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
