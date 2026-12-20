import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, HelpCircle, MessageSquare } from "lucide-react";
import { Reveal } from "@/components/motion";
import { FaqAccordion, type FaqItem } from "@/components/public/faq-accordion";

export const metadata: Metadata = {
  title: "FAQ — Smart Finance",
  description:
    "Frequently asked questions about Smart Finance accounts, monthly budgets, subscription plans, exports, and security.",
};

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "what-is-smart-finance",
    category: "General",
    question: "What is Smart Finance?",
    answer:
      "Smart Finance is a personal finance management platform that helps you track financial accounts, record income and expenses, organize monthly budgets by category, and monitor your cash flow from one clean dashboard.",
  },
  {
    id: "free-plan-included",
    category: "Plans & Billing",
    question: "Is Smart Finance free to start?",
    answer:
      "Yes. Every newly registered account automatically starts on the Free plan ($0/month) with no credit card required. The Free plan includes 1 financial account, up to 3 monthly budgets per calendar month, basic transaction tracking, and the core dashboard.",
  },
  {
    id: "plan-differences",
    category: "Plans & Billing",
    question: "What is the difference between Free, Plus, Pro, and Business?",
    answer:
      "Free ($0) supports 1 account and 3 monthly budgets. Plus ($5.99/mo or $57.50/yr) unlocks up to 5 accounts, unlimited monthly budgets, monthly reports, and CSV export. Pro ($11.99/mo or $115/yr) adds unlimited accounts, advanced analytics, and priority support. Business ($24.99/mo or $240/yr) includes all Pro features plus configurable team-member capacity as multi-user tools roll out.",
  },
  {
    id: "payment-activation",
    category: "Plans & Billing",
    question: "How are paid subscriptions activated?",
    answer:
      "When you select a paid plan on the Pricing page and submit checkout, a pending subscription and payment request are created. Paid plans are only activated after payment is verified by our billing system or explicitly approved by an authorized administrator. Pending payments never prematurely charge or unlock paid features.",
  },
  {
    id: "downgrade-data",
    category: "Plans & Billing",
    question: "Will I lose my financial data if I cancel or downgrade?",
    answer:
      "Never. Cancelling or downgrading a paid plan reverts your account to the Free plan while preserving all of your existing accounts, transactions, and budgets. If you have more records than the Free plan allows, you can still view, edit, and delete existing records—you simply cannot create additional ones until you are within your plan limit or upgrade again.",
  },
  {
    id: "monthly-budget-limit",
    category: "Features & Limits",
    question: "How does the 3 monthly budgets limit on the Free plan work?",
    answer:
      "The limit applies per calendar month and year. Historical budgets from previous months do not count against your current month's allowance, so you can track up to 3 category budgets every single month on the Free plan.",
  },
  {
    id: "csv-and-analytics",
    category: "Features & Limits",
    question: "Which plans include CSV Export and Advanced Analytics?",
    answer:
      "CSV Export is available on Plus, Pro, and Business plans. Advanced Analytics (deeper cash-flow trends and category breakdowns) is available on Pro and Business plans. Both are enforced securely on the server.",
  },
  {
    id: "data-security",
    category: "Security & Privacy",
    question: "How does Smart Finance protect my account and financial data?",
    answer:
      "Passwords are never stored in plain text—they are hashed with bcryptjs. Sessions use HTTP-only signed JWT cookies verified against your live account status on every request, and all financial queries are strictly scoped to your authenticated user ID.",
  },
  {
    id: "suspended-account",
    category: "Security & Privacy",
    question: "What should I do if I cannot sign in or my account is suspended?",
    answer:
      "If you see a suspension notice or have trouble accessing your account, please reach out through our Contact Us page with your registered email address so an administrator can review and assist you.",
  },
];

export default function FaqPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16">
      <Reveal>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <HelpCircle className="h-3.5 w-3.5" />
          Frequently Asked Questions
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Answers to common Smart Finance questions
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
          Everything you need to know about accounts, monthly budgets,
          subscription plans, billing verification, and data security.
        </p>
      </Reveal>

      <div className="mt-10">
        <FaqAccordion items={FAQ_ITEMS} />
      </div>

      <Reveal delay={120}>
        <section className="mt-12 flex flex-col items-start justify-between gap-5 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/90 to-white p-7 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-950">
              Still have a question?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore our Help &amp; Support guides or send a direct message to
              our team.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/help"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-700"
            >
              Help &amp; Support
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <MessageSquare className="h-4 w-4" />
              Contact Us
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </Reveal>
    </main>
  );
}
