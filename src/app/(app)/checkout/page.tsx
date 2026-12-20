import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializePlan } from "@/lib/plans";
import { getActiveSubscription } from "@/lib/entitlements";
import { CheckoutClient } from "@/components/app/checkout-client";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; interval?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const initialPlanSlug = (params.plan || "pro").toLowerCase();
  const initialInterval =
    params.interval?.toUpperCase() === "YEARLY" ? "YEARLY" : "MONTHLY";

  const [rawPlans, activeSub] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { monthlyPrice: "asc" }],
    }),
    getActiveSubscription(user.id),
  ]);

  const plans = rawPlans.map(serializePlan);
  const currentPlanName = activeSub.ok ? activeSub.plan.name : "Free";

  return (
    <CheckoutClient
      plans={plans}
      initialPlanSlug={initialPlanSlug}
      initialInterval={initialInterval}
      currentPlanName={currentPlanName}
    />
  );
}
