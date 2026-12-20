import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Reveal } from "@/components/motion";

export const metadata: Metadata = {
  title: "Terms & Conditions — Smart Finance",
  description:
    "Terms and conditions governing use of Smart Finance accounts, subscription plans, billing, and acceptable use.",
};

export default function TermsConditionsPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16">
      <Reveal>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <FileText className="h-3.5 w-3.5" />
          Legal Terms
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Terms &amp; Conditions
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Last updated: December 20, 2026
        </p>
        <p className="mt-4 text-base leading-7 text-slate-600">
          By creating an account or using Smart Finance, you agree to the
          following terms governing your access to the platform, subscription
          plans, and related services.
        </p>
      </Reveal>

      <div className="mt-10 space-y-6">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            1. Accounts &amp; Security
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            You are responsible for maintaining the confidentiality of your
            login credentials and for all activity performed under your account.
            Accounts that violate these terms or pose a security risk may be
            suspended by an administrator until reviewed.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            2. Subscription Plans &amp; Billing
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
            <li>
              • New accounts automatically begin on the <strong className="text-slate-800">Free</strong> plan at $0 with no payment required.
            </li>
            <li>
              • Paid plans (<strong className="text-slate-800">Plus, Pro, Business</strong>) are billed according to the prices displayed on the{" "}
              <Link href="/pricing" className="font-semibold text-indigo-600 hover:underline">
                Pricing page
              </Link>{" "}
              at the time of checkout.
            </li>
            <li>
              • Paid subscriptions are activated only after verified payment confirmation or explicit authorized administrator approval. Pending payments do not grant paid plan entitlements.
            </li>
            <li>
              • Plan prices, limits, and upcoming features may be updated over time; changes will be clearly communicated on the Pricing page.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            3. Cancellation &amp; Downgrades
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            You may cancel an active paid subscription from your Subscription
            page at any time. Upon cancellation or expiration, your account
            reverts to the Free plan. Existing accounts, transactions, and
            budgets are never automatically deleted; if existing records exceed
            Free plan limits, you retain read, edit, and delete access until you
            are within the plan limit or upgrade again.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            4. Acceptable Use
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            You agree not to attempt to bypass subscription limits, probe or
            exploit API endpoints, access another user&apos;s workspace, or use
            Smart Finance for unlawful activity.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            5. Financial Information Disclaimer
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Smart Finance provides personal budgeting, tracking, and analytical
            tools for informational purposes only. Nothing on the platform or
            blog constitutes licensed financial, tax, or legal advice.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            6. Questions
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            If you have questions regarding these Terms &amp; Conditions, please{" "}
            <Link href="/contact" className="font-semibold text-indigo-600 hover:underline">
              contact our team
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
