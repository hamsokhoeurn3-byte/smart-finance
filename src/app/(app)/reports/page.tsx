import Link from "next/link";
import { ArrowRight, FileBarChart2, Lock } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getAuthorizedMonthlyReport } from "@/lib/monthly-reports";
import { MonthlyReportsClient } from "@/components/app/monthly-reports-client";

export default async function MonthlyReportsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const result = await getAuthorizedMonthlyReport(user.id, user.currency, {
    month: currentMonth,
    year: currentYear,
    page: 1,
    limit: 15,
    now,
  });

  if (!result.ok) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Financial Reporting
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Monthly Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Analyze monthly income, expenses, budgets, trends, and export
            complete CSV statements.
          </p>
        </div>

        <section className="rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/50 p-8 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100/80 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
            <Lock className="h-3.5 w-3.5" />
            Plus, Pro &amp; Business Feature
          </span>
          <h2 className="mt-4 flex items-center gap-2 text-2xl font-extrabold text-slate-950">
            <FileBarChart2 className="h-6 w-6 text-indigo-600" />
            Upgrade to Unlock Monthly Reports
          </h2>
          <p className="mt-2.5 text-sm leading-6 text-slate-600">
            {result.error}
          </p>
          <ul className="mt-5 grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
            <li>• Full monthly income &amp; expense analysis</li>
            <li>• Category spending breakdown &amp; charts</li>
            <li>• Budget utilization &amp; remaining balances</li>
            <li>• Previous-month comparison &amp; insights</li>
            <li>• Filterable monthly transaction ledger</li>
            <li>• Downloadable CSV monthly reports</li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              View Plans &amp; Upgrade
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/subscription"
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Manage Subscription
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <MonthlyReportsClient
      initialReport={result.report}
      maxMonth={currentMonth}
      maxYear={currentYear}
    />
  );
}
