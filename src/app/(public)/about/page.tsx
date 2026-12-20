import Link from "next/link";
import { ArrowLeft, ArrowRight, Database, ShieldCheck } from "lucide-react";
import { Reveal } from "@/components/motion";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            About Smart Finance
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Clarity and control over your personal finances
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Smart Finance is a personal finance management system built with
            Next.js, TypeScript, and MySQL. Track your income and expenses,
            manage budgets, and gain clear insights into your financial health.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <Reveal delay={80}>
            <div className="h-full rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-xl font-bold text-slate-900">
                Our mission
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                We believe everyone should have a clear picture of their
                finances. Smart Finance helps you understand where your money
                goes, plan your spending, and build healthier financial habits
                in a private workspace you own.
              </p>
            </div>
          </Reveal>

          <Reveal delay={140}>
            <div className="h-full rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Database className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-xl font-bold text-slate-900">
                Technology
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>• Next.js 16 with React 19</li>
                <li>• TypeScript for strict type safety</li>
                <li>• MySQL 8 via Prisma ORM</li>
                <li>• bcryptjs password hashing</li>
                <li>• HTTP-only signed JWT session cookies</li>
              </ul>
            </div>
          </Reveal>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-8 text-sm font-semibold">
          <Link
            href="/features"
            className="inline-flex items-center gap-1.5 text-slate-600 transition-colors hover:text-indigo-600"
          >
            <ArrowLeft className="h-4 w-4" /> Previous: Features
          </Link>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 text-indigo-600 transition-colors hover:text-indigo-700"
          >
            Next: Pricing <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
  );
}
