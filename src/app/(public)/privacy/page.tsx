import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Reveal } from "@/components/motion";

export const metadata: Metadata = {
  title: "Privacy Policy — Smart Finance",
  description:
    "How Smart Finance collects, uses, stores, and protects your account and personal finance information.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16">
      <Reveal>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Legal &amp; Privacy
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Last updated: December 20, 2026
        </p>
        <p className="mt-4 text-base leading-7 text-slate-600">
          Smart Finance respects your privacy and is committed to protecting the
          personal and financial information you choose to manage within our
          platform. This Privacy Policy explains what information we collect,
          how we use it, and how we safeguard it.
        </p>
      </Reveal>

      <div className="mt-10 space-y-6">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            1. Information We Collect
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
            <li>
              • <strong className="text-slate-800">Account Information:</strong>{" "}
              Your name, email address, currency preference, and securely hashed
              password when you register.
            </li>
            <li>
              • <strong className="text-slate-800">Financial Workspace Data:</strong>{" "}
              Accounts, transactions, categories, and monthly budgets that you
              voluntarily create inside Smart Finance.
            </li>
            <li>
              • <strong className="text-slate-800">Subscription &amp; Billing Records:</strong>{" "}
              Your selected plan, billing interval, subscription status, and
              verified payment references required to deliver paid features.
            </li>
            <li>
              • <strong className="text-slate-800">Contact Inquiries:</strong>{" "}
              Messages you submit through our Contact Us form so we can respond
              to your support requests.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            2. How We Use Your Information
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
            <li>• Authenticate your session and secure access to your private workspace.</li>
            <li>• Provide dashboards, budgets, transaction ledgers, exports, and analytics according to your active plan.</li>
            <li>• Verify manual or gateway payments and maintain accurate subscription history.</li>
            <li>• Respond to customer support inquiries and maintain platform security and audit integrity.</li>
          </ul>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            We <strong className="text-slate-900">do not sell, rent, or trade</strong>{" "}
            your personal or financial data to third-party advertisers.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            3. Data Security &amp; Access Controls
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Smart Finance applies industry-standard protections including
            salted bcryptjs password hashing, HTTP-only signed JWT session
            cookies, strict server-side authorization checks, and database-level
            user scoping so other customers cannot view or modify your records.
            Administrative actions are restricted to active administrator
            accounts and recorded in immutable audit logs with automatic secret
            redaction.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            4. Data Retention &amp; Your Choices
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            We retain your financial records for as long as your account remains
            active so your historical reports stay accurate—even if you cancel
            or downgrade a paid subscription. You may edit or delete individual
            accounts, budgets, and transactions from your dashboard at any time,
            or contact us to request account assistance or deletion.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            5. Cookies &amp; Contact
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            For details on how we use session cookies, please read our{" "}
            <Link href="/cookies" className="font-semibold text-indigo-600 hover:underline">
              Cookie Policy
            </Link>
            . If you have questions about this Privacy Policy, please reach out
            via our{" "}
            <Link href="/contact" className="font-semibold text-indigo-600 hover:underline">
              Contact Us
            </Link>{" "}
            page.
          </p>
        </section>
      </div>
    </main>
  );
}
