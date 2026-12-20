import { z } from "zod";
import { parseEntitlements, type PlanEntitlements } from "@/lib/entitlements";

export interface SerializedPlan {
  id: string;
  slug: string;
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
  maxAccounts: number | null;
  maxMonthlyBudgets: number | null;
  maxTeamMembers: number | null;
  features: string[];
  entitlements: PlanEntitlements;
  yearlySavingsAmount: number;
  yearlySavingsPercent: number;
  activeSubscribersCount?: number;
}

export function parseFeaturesJson(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
    return [];
  } catch {
    return [];
  }
}

export function serializePlan(plan: {
  id: string;
  slug: string;
  name: string;
  description: string;
  monthlyPrice: unknown;
  yearlyPrice: unknown;
  currency: string;
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
  maxAccounts?: number | null;
  maxMonthlyBudgets?: number | null;
  maxTeamMembers?: number | null;
  featuresJson: string;
  entitlementsJson?: string | null;
  _count?: { subscriptions?: number };
}): SerializedPlan {
  const monthlyPrice = Number(plan.monthlyPrice);
  const yearlyPrice = Number(plan.yearlyPrice);
  const fullYearAtMonthly = monthlyPrice * 12;
  const yearlySavingsAmount =
    fullYearAtMonthly > yearlyPrice
      ? Number((fullYearAtMonthly - yearlyPrice).toFixed(2))
      : 0;
  const yearlySavingsPercent =
    fullYearAtMonthly > 0 && yearlySavingsAmount > 0
      ? Math.round((yearlySavingsAmount / fullYearAtMonthly) * 100)
      : 0;

  return {
    id: plan.id,
    slug: plan.slug,
    name: plan.name,
    description: plan.description,
    monthlyPrice,
    yearlyPrice,
    currency: plan.currency,
    isPopular: plan.isPopular,
    isActive: plan.isActive,
    sortOrder: plan.sortOrder,
    maxAccounts: plan.maxAccounts ?? null,
    maxMonthlyBudgets: plan.maxMonthlyBudgets ?? null,
    maxTeamMembers: plan.maxTeamMembers ?? null,
    features: parseFeaturesJson(plan.featuresJson),
    entitlements: parseEntitlements(plan.entitlementsJson),
    yearlySavingsAmount,
    yearlySavingsPercent,
    activeSubscribersCount: plan._count?.subscriptions,
  };
}

export function formatPrice(amount: number): string {
  if (amount === 0) return "$0";
  if (Number.isInteger(amount)) return `$${amount}`;
  return `$${amount.toFixed(2)}`;
}

const entitlementsSchema = z.object({
  implemented: z.object({
    basicDashboard: z.boolean(),
    advancedDashboard: z.boolean(),
    monthlyReports: z.boolean(),
    csvExport: z.boolean(),
    advancedAnalytics: z.boolean(),
    prioritySupport: z.boolean(),
  }),
  upcoming: z.object({
    savingsGoals: z.boolean(),
    pdfExcelExport: z.boolean(),
    teamMembers: z.boolean(),
    sharedAccounts: z.boolean(),
    teamExpenseManagement: z.boolean(),
  }),
});

const nullableIntLimit = z.union([z.null(), z.coerce.number().int().min(0).max(100000)]);

export const createPlanSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, and hyphens.")
    .min(2)
    .max(60),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(255),
  monthlyPrice: z.coerce.number().min(0).max(99999).finite(),
  yearlyPrice: z.coerce.number().min(0).max(999999).finite(),
  isPopular: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(10),
  maxAccounts: nullableIntLimit.optional(),
  maxMonthlyBudgets: nullableIntLimit.optional(),
  maxTeamMembers: nullableIntLimit.optional(),
  features: z.array(z.string().trim().min(1).max(160)).min(1).max(20),
  entitlements: entitlementsSchema.optional(),
});

export const updatePlanSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(5).max(255).optional(),
  monthlyPrice: z.coerce.number().min(0).max(99999).finite().optional(),
  yearlyPrice: z.coerce.number().min(0).max(999999).finite().optional(),
  isPopular: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  maxAccounts: nullableIntLimit.optional(),
  maxMonthlyBudgets: nullableIntLimit.optional(),
  maxTeamMembers: nullableIntLimit.optional(),
  features: z.array(z.string().trim().min(1).max(160)).min(1).max(20).optional(),
  entitlements: entitlementsSchema.optional(),
});

export const createSubscriptionSchema = z.object({
  planId: z.string().trim().min(1),
  billingInterval: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  notes: z.string().trim().max(255).optional(),
});
