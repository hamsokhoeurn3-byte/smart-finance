import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CreditCard,
  FileSpreadsheet,
  HelpCircle,
  LifeBuoy,
  Mail,
  PieChart,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Reveal } from "@/components/motion";

export const metadata: Metadata = {
  title: "Help & Support — Smart Finance",
  description:
    "Get started with Smart Finance, troubleshoot common issues, and contact our support team.",
};

const GUIDES = [
  {
    icon: Wallet,
    title: "Setting Up Financial Accounts",
    description:
      "Add Cash, Bank, or Wallet accounts from the Accounts page to track opening balances and live totals across your workspace.",
    href: "/register",
    cta: "Open Workspace",
  },
  {
    icon: PieChart,
    title: "Organizing Monthly Budgets",
    description:
      "Assign spending limits to categories each calendar month and watch real-time progress bars as transactions are recorded.",
    href: "/features",
    cta: "Explore Features",
  },
  {
    icon: CreditCard,
    title: "Upgrading & Managing Plans",
    description:
      "Compare Free, Plus, Pro, and Business plans, submit an upgrade via Checkout, or review your subscription status and history.",
    href: "/pricing",
    cta: "View Pricing",
  },
  {
    icon: FileSpreadsheet,
    title: "CSV Exports & Advanced Analytics",
    description:
      "Export your transaction ledger to CSV on Plus and higher, or unlock deeper trend analytics on Pro and Business plans.",
    href: "/faq",
    cta: "Read FAQ",
  },
];

export default function HelpSupportPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16">
      <Reveal>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <LifeBuoy className="h-3.5 w-3.5" />
          Help &amp; Support Center
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          How can we help you today?
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
          Browse quick-start guides, review troubleshooting steps, or reach out
          directly to our support team for account and billing assistance.
        </p>
      </Reveal>

      {/* Quick-Start Guides */}
      <section className="mt-12">
        <h2 className="text-lg font-bold text-slate-950">Quick-Start Guides</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {GUIDES.map((guide, index) => {
            const Icon = guide.icon;
            return (
              <Reveal key={guide.title} delay={index * 60}>
                <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-shadow hover:shadow-md">
                  <div>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-bold text-slate-900">
                      {guide.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {guide.description}
                    </p>
                  </div>
                  <div className="mt-5">
                    <Link
                      href={guide.href}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {guide.cta} <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Troubleshooting & Support Channels */}
      <section className="mt-12 grid gap-6 md:grid-cols-3">
        <Reveal delay={60}>
          <div className="h-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <HelpCircle className="h-5 w-5 text-indigo-600" />
            <h3 className="mt-3 text-base font-bold text-slate-900">
              Common Questions
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Find instant answers about plan limits, payment verification,
              downgrades, and data security.
            </p>
            <Link
              href="/faq"
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline"
            >
              Visit FAQ <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={110}>
          <div className="h-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <BookOpen className="h-5 w-5 text-emerald-600" />
            <h3 className="mt-3 text-base font-bold text-slate-900">
              Guides &amp; Financial Tips
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Read practical articles on budgeting, expense tracking, and
              getting the most out of Smart Finance.
            </p>
            <Link
              href="/blog"
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline"
            >
              Read Blog <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={160}>
          <div className="h-full rounded-2xl border border-indigo-200 bg-indigo-50/60 p-6 shadow-xs">
            <Mail className="h-5 w-5 text-indigo-600" />
            <h3 className="mt-3 text-base font-bold text-slate-900">
              Direct Support
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Need help with billing verification, account access, or bug
              reports? Send us a message and we will respond promptly.
            </p>
            <Link
              href="/contact"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              Contact Support <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>
      </section>

      {/* Account Safety Note */}
      <Reveal delay={180}>
        <div className="mt-10 flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50 p-5 text-sm text-slate-600">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p className="leading-6">
            <strong className="text-slate-900">Security reminder:</strong> Smart
            Finance support will never ask for your password. For privacy or
            legal questions, review our{" "}
            <Link href="/privacy" className="font-semibold text-indigo-600 hover:underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms" className="font-semibold text-indigo-600 hover:underline">
              Terms &amp; Conditions
            </Link>
            .
          </p>
        </div>
      </Reveal>
    </main>
  );
}
