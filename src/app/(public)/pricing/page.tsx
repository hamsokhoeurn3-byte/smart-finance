import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { serializePlan } from "@/lib/plans";
import { Reveal } from "@/components/motion";
import { PricingSectionClient } from "@/components/pricing/pricing-section-client";

export const metadata: Metadata = {
  title: "Pricing | Smart Finance",
  description:
    "Compare Smart Finance Free, Plus, Pro, and Business plans with monthly and yearly savings.",
};

export default async function PricingPage() {
  const [rawPlans, user] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { monthlyPrice: "asc" }],
    }),
    getCurrentUser(),
  ]);

  const activeSub = user
    ? await prisma.userSubscription.findFirst({
        where: {
          userId: user.id,
          status: { in: ["ACTIVE", "PENDING_APPROVAL"] },
        },
        include: { plan: { select: { slug: true } } },
        orderBy: { createdAt: "desc" },
      })
    : null;

  const plans = rawPlans.map(serializePlan);

  return (
    <main className="mx-auto max-w-6xl px-5 py-16">
      <Reveal>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Pricing Plans
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            Simple, transparent pricing for every stage
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Start free and upgrade anytime. Save 20% when you choose annual
            billing.
          </p>
        </div>
      </Reveal>

      <div className="mt-10">
        <PricingSectionClient
          plans={plans}
          isAuthenticated={Boolean(user)}
          currentPlanSlug={activeSub?.plan.slug ?? null}
          currentStatus={activeSub?.status ?? null}
          showComparison={true}
        />
      </div>

      <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-8 text-sm font-semibold">
        <Link
          href="/about"
          className="inline-flex items-center gap-1.5 text-slate-600 transition-colors hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Previous: About
        </Link>
        <Link
          href="/contact"
          className="inline-flex items-center gap-1.5 text-indigo-600 transition-colors hover:text-indigo-700"
        >
          Next: Contact <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </main>
  );
}
