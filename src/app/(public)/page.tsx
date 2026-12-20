import Link from "next/link";
import {
  ArrowRight,
  ArrowDown,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Check,
  ChevronRight,
  Clock,
  CreditCard,
  Database,
  Lock,
  Mail,
  PieChart,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { AnimatedCounter, Reveal } from "@/components/motion";
import { ContactForm } from "@/components/contact-form";
import { PricingSectionClient } from "@/components/pricing/pricing-section-client";
import { prisma } from "@/lib/prisma";
import { serializePlan } from "@/lib/plans";
import { formatBlogDate } from "@/lib/blog";

const FEATURES = [
  {
    icon: BarChart3,
    title: "Track transactions",
    description:
      "Record income and expenses with categories, descriptions, and dates in a clear, searchable ledger.",
    accent: "bg-indigo-50 text-indigo-600",
  },
  {
    icon: PieChart,
    title: "Plan monthly budgets",
    description:
      "Set spending limits per category or goal and monitor progress visually before you overspend.",
    accent: "bg-emerald-50 text-emerald-600",
  },
  {
    icon: CreditCard,
    title: "Manage accounts",
    description:
      "Organize cash, bank, and digital wallet balances side by side in your preferred currency.",
    accent: "bg-violet-50 text-violet-600",
  },
  {
    icon: Lock,
    title: "Secure authentication",
    description:
      "Protected with bcrypt password hashing and HTTP-only signed JWT session cookies.",
    accent: "bg-amber-50 text-amber-600",
  },
  {
    icon: ShieldCheck,
    title: "Strict data isolation",
    description:
      "Every query is scoped per user with server-side validation and route-level authorization.",
    accent: "bg-sky-50 text-sky-600",
  },
  {
    icon: Users,
    title: "Admin overview",
    description:
      "Dedicated role-protected administration view for platform statistics and governance.",
    accent: "bg-rose-50 text-rose-600",
  },
];

const TECH_STACK = [
  { label: "Framework", value: "Next.js 16 + React 19" },
  { label: "Language", value: "TypeScript (Strict)" },
  { label: "Database", value: "MySQL 8 via Prisma ORM" },
  { label: "Security", value: "bcryptjs + HTTP-only JWT" },
];

export default async function Home() {
  const [rawPlans, latestPosts] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { monthlyPrice: "asc" }],
    }),
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED" },
      include: { category: { select: { name: true, slug: true } } },
      orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
      take: 3,
    }),
  ]);
  const plans = rawPlans.map(serializePlan);

  return (
    <main>
        {/* 1. HOME / HERO SECTION */}
        <section
          id="home"
          className="bg-hero-mesh bg-subtle-grid relative overflow-hidden border-b border-slate-200/70"
        >
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:grid-cols-2 md:items-center md:py-28">
            <Reveal>
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs">
                <Sparkles className="h-3.5 w-3.5" />
                <span>YOUR MONEY, MADE CLEAR</span>
              </div>

              <h1 className="mt-5 text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-950 sm:text-5xl">
                Take control of your{" "}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                  financial life.
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
                Understand where your money goes, plan monthly budgets, and
                build healthier financial habits with one clean, distraction-free
                dashboard.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-600/30"
                >
                  Create free account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50"
                >
                  Sign in
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" /> Free forever
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" /> No bank
                  credentials required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" /> Private MySQL
                  storage
                </span>
              </div>
            </Reveal>

            {/* Interactive animated preview card */}
            <Reveal delay={120}>
              <div className="relative">
                <div className="animate-pulse-soft pointer-events-none absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-indigo-500/15 via-violet-500/10 to-emerald-500/15 blur-2xl" />
                <div className="animate-float-slow relative rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-xl shadow-slate-900/5 backdrop-blur sm:p-7">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Monthly Overview · Sample
                      </p>
                      <p className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950">
                        <AnimatedCounter
                          value={4820}
                          prefix="$"
                          decimals={2}
                        />
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Available net balance
                      </p>
                    </div>
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                      <Wallet className="h-6 w-6" />
                    </span>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3.5">
                    <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 transition-transform duration-200 hover:-translate-y-0.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                        <span>Income</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-slate-900">
                        <AnimatedCounter value={5600} prefix="$" />
                      </p>
                    </div>

                    <div className="rounded-2xl border border-rose-100 bg-rose-50/70 p-4 transition-transform duration-200 hover:-translate-y-0.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-rose-700">
                        <span>Expenses</span>
                        <ArrowDownRight className="h-4 w-4" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-slate-900">
                        <AnimatedCounter value={780} prefix="$" />
                      </p>
                    </div>
                  </div>

                  <div className="mt-6">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>Monthly budget health</span>
                      <span className="font-semibold text-indigo-600">
                        86% remaining
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-1000" />
                    </div>
                  </div>

                  <div className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5">
                    <div className="flex items-center justify-between py-2.5 text-xs">
                      <span className="font-medium text-slate-700">
                        Monthly Salary
                      </span>
                      <span className="font-semibold text-emerald-600">
                        +$5,600.00
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 text-xs">
                      <span className="font-medium text-slate-700">
                        Groceries & Dining
                      </span>
                      <span className="font-semibold text-rose-600">
                        −$420.00
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] text-slate-400">
                    Illustrative preview — sign in to view your real data.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Smooth scroll connector cue */}
          <div className="pb-8 text-center">
            <a
              href="#features"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/80 px-4 py-1.5 text-xs font-medium text-slate-500 shadow-xs transition-all hover:border-indigo-200 hover:text-indigo-600"
            >
              Scroll to explore
              <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
            </a>
          </div>
        </section>

        {/* 2. FEATURES SECTION */}
        <section
          id="features"
          className="border-b border-slate-200/70 bg-white py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                    Features
                  </p>
                  <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                    Everything you need to stay on top of your finances
                  </h2>
                  <p className="mt-3 text-base text-slate-600">
                    Thoughtfully designed tools that keep daily tracking fast,
                    clear, and reliable.
                  </p>
                </div>
                <Link
                  href="/features"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  Open full page <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <Reveal key={feature.title} delay={idx * 70}>
                    <article className="group h-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-950/5">
                      <div
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feature.accent} transition-transform duration-300 group-hover:scale-110`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-4 text-lg font-bold text-slate-900">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        {feature.description}
                      </p>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. ABOUT SECTION */}
        <section
          id="about"
          className="border-b border-slate-200/70 bg-slate-50 py-20 sm:py-24"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-2 md:items-center">
            <Reveal>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                About Smart Finance
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Built for clarity, privacy, and everyday financial confidence
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                We believe everyone deserves a clear, honest view of their
                finances without cluttered spreadsheets or invasive bank
                scraping. Smart Finance brings income, expenses, budgets, and
                accounts together in a clean workspace you control.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/about"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition-all hover:border-indigo-200 hover:text-indigo-600"
                >
                  Read more about us <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>

            <Reveal delay={120}>
              <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Database className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Modern Architecture
                    </h3>
                    <p className="text-xs text-slate-500">
                      Fast, type-safe, and easy to self-host
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {TECH_STACK.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 transition-colors hover:border-indigo-100 hover:bg-indigo-50/30"
                    >
                      <p className="text-xs font-medium text-slate-500">
                        {item.label}
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 4. PRICING SECTION */}
        <section
          id="pricing"
          className="border-b border-slate-200/70 bg-white py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <div className="mx-auto max-w-2xl text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                  Pricing
                </p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                  Simple, transparent, and free to start
                </h2>
                <p className="mt-3 text-base text-slate-600">
                  No hidden fees or paywalled essentials. Start organizing your
                  money in seconds.
                </p>
              </div>
            </Reveal>

            <Reveal delay={100}>
              <div className="mt-10">
                <PricingSectionClient plans={plans} showComparison={false} />
                <div className="mt-8 text-center">
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                  >
                    Compare all plan features <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 5. BLOG SECTION */}
        <section
          id="blog"
          className="border-b border-slate-200/70 bg-slate-50 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                    Smart Finance Blog
                  </p>
                  <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                    Practical insights for smarter money decisions
                  </h2>
                  <p className="mt-3 text-base text-slate-600">
                    Explore guides on budgeting, saving goals, and personal
                    finance clarity.
                  </p>
                </div>
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  Explore all articles <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>

            {latestPosts.length === 0 ? (
              <p className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                New articles coming soon.
              </p>
            ) : (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {latestPosts.map((post, idx) => (
                  <Reveal key={post.id} delay={idx * 70}>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-950/5"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                        {post.featuredImage ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={post.featuredImage}
                            alt={post.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-800 to-indigo-900 text-xs font-medium text-white/75">
                            Smart Finance
                          </div>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-6">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {post.category.name}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                            <Clock className="h-3.5 w-3.5" />
                            {post.readingTimeMinutes} min
                          </span>
                        </div>
                        <h3 className="mt-3 line-clamp-2 text-lg font-bold tracking-tight text-slate-950 transition-colors group-hover:text-indigo-700">
                          {post.title}
                        </h3>
                        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">
                          {post.excerpt}
                        </p>
                        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                          <span className="truncate font-medium text-slate-700">
                            {post.authorName}
                          </span>
                          <span className="shrink-0">
                            {formatBlogDate(post.publishedAt || post.createdAt)}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 6. CONTACT SECTION */}
        <section id="contact" className="bg-white py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-2 md:items-start">
            <Reveal>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Contact
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Have questions? We&rsquo;re here to help.
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Reach out with feedback, setup questions, or feature ideas for
                your Smart Finance workspace.
              </p>

              <div className="mt-8 space-y-4">
                <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Mail className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Email</p>
                    <p className="text-sm text-slate-600">
                      hamsokhoeurn3@gmail.com
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Security reminder
                    </p>
                    <p className="text-sm text-slate-600">
                      Never share bank passwords or payment-card numbers when
                      asking for support.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={120}>
              <ContactForm />
            </Reveal>
          </div>
        </section>
      </main>
  );
}
