import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CreditCard,
  Lock,
  PieChart,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Reveal } from "@/components/motion";

const FEATURES = [
  {
    icon: BarChart3,
    title: "Track transactions",
    description:
      "Record income and expenses with categories, amounts, and dates in a clear ledger.",
    accent: "bg-indigo-50 text-indigo-600",
  },
  {
    icon: PieChart,
    title: "Plan budgets",
    description:
      "Set monthly spending limits and monitor your progress visually in real time.",
    accent: "bg-emerald-50 text-emerald-600",
  },
  {
    icon: CreditCard,
    title: "Manage accounts",
    description:
      "Create cash, bank, and digital wallet accounts with clean balance tracking.",
    accent: "bg-violet-50 text-violet-600",
  },
  {
    icon: Lock,
    title: "Secure authentication",
    description:
      "Registration and login with bcrypt hashed passwords and HTTP-only signed JWT cookies.",
    accent: "bg-amber-50 text-amber-600",
  },
  {
    icon: ShieldCheck,
    title: "User data isolation",
    description:
      "Every user can only access their own financial records with server-side ownership checks.",
    accent: "bg-sky-50 text-sky-600",
  },
  {
    icon: Users,
    title: "Admin panel",
    description:
      "Administrators can view platform-level statistics through a role-protected overview.",
    accent: "bg-rose-50 text-rose-600",
  },
];

export default function FeaturesPage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-16">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Features
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Everything you need to manage your finances
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600 leading-relaxed">
            Built to keep daily financial tracking fast, private, and clear.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => {
            const Icon = f.icon;
            return (
              <Reveal key={f.title} delay={idx * 60}>
                <article className="group h-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-950/5">
                  <div
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${f.accent} transition-transform duration-300 group-hover:scale-110`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-slate-900">
                    {f.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {f.description}
                  </p>
                </article>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-8 text-sm font-semibold">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-slate-600 transition-colors hover:text-indigo-600"
          >
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <Link
            href="/about"
            className="inline-flex items-center gap-1.5 text-indigo-600 transition-colors hover:text-indigo-700"
          >
            Next: About <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
  );
}
