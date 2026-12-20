import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CreditCard,
  FileText,
  Landmark,
  PieChart,
  Sparkles,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export default async function AdminOverviewPage() {
  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    totalAccounts,
    totalTransactions,
    totalBudgets,
    activeSubscriptions,
    pendingSubscriptions,
    totalPayments,
    pendingPayments,
    verifiedRevenueAgg,
    publishedBlogPosts,
    plans,
    recentUsers,
    recentTransactions,
    recentSubscriptions,
    recentAuditLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.account.count(),
    prisma.transaction.count(),
    prisma.budget.count(),
    prisma.userSubscription.count({ where: { status: "ACTIVE" } }),
    prisma.userSubscription.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.payment.count(),
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.payment.aggregate({
      where: { status: "SUCCEEDED" },
      _sum: { amount: true },
    }),
    prisma.blogPost.count({ where: { status: "PUBLISHED" } }),
    prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        _count: {
          select: {
            subscriptions: { where: { status: "ACTIVE" } },
          },
        },
      },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.transaction.findMany({
      orderBy: { occurredAt: "desc" },
      take: 5,
      include: {
        user: { select: { name: true, email: true } },
        category: { select: { name: true } },
      },
    }),
    prisma.userSubscription.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        user: { select: { name: true, email: true } },
        plan: { select: { name: true } },
      },
    }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        actor: { select: { name: true, email: true } },
      },
    }),
  ]);

  const verifiedRevenue = Number(verifiedRevenueAgg._sum.amount || 0);

  const kpis = [
    {
      label: "Total Users",
      value: totalUsers,
      sub: `${activeUsers} active · ${suspendedUsers} suspended`,
      href: "/admin/users",
      icon: Users,
      accent: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Active Subscriptions",
      value: activeSubscriptions,
      sub: `${pendingSubscriptions} pending approval`,
      href: "/admin/plans",
      icon: Sparkles,
      accent: "bg-violet-50 text-violet-600",
    },
    {
      label: "Payments & Verified Revenue",
      value: `$${verifiedRevenue.toFixed(2)}`,
      sub: `${totalPayments} total · ${pendingPayments} pending`,
      href: "/admin/plans",
      icon: CreditCard,
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Platform Finance",
      value: totalTransactions,
      sub: `${totalAccounts} accounts · ${totalBudgets} budgets`,
      href: "/admin/finance",
      icon: Landmark,
      accent: "bg-sky-50 text-sky-600",
    },
    {
      label: "Published Blog Posts",
      value: publishedBlogPosts,
      sub: "Live on /blog",
      href: "/admin/blog",
      icon: FileText,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: "Admin Audit Events",
      value: recentAuditLogs.length,
      sub: "Recent recorded actions",
      href: "/admin/audit-logs",
      icon: Activity,
      accent: "bg-slate-100 text-slate-700",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
          Platform Overview
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Real-time metrics across users, subscriptions, payments, finance, and
          content.
        </p>
      </div>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-950">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
            </Link>
          );
        })}
      </section>

      {/* Plan Distribution + Pending Payment Summary */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold text-slate-950">
              <PieChart className="h-4 w-4 text-indigo-600" />
              Subscription Plan Distribution
            </h2>
            <Link
              href="/admin/plans"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-5 space-y-3.5">
            {plans.map((p) => {
              const pct =
                activeSubscriptions > 0
                  ? Math.round(
                      (p._count.subscriptions / activeSubscriptions) * 100
                    )
                  : 0;
              return (
                <div key={p.id}>
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {p.name}
                    </span>
                    <span className="text-slate-500">
                      {p._count.subscriptions} active ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${Math.max(pct, p._count.subscriptions > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Users */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-950">Recent Registrations</h2>
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {recentUsers.map((u) => (
              <Link
                key={u.id}
                href={`/admin/users/${u.id}`}
                className="flex items-center justify-between py-2.5 hover:text-indigo-700"
              >
                <div>
                  <p className="font-semibold text-slate-900">{u.name}</p>
                  <p className="text-slate-500">{u.email}</p>
                </div>
                <div className="text-right">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      u.status === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {u.role} · {u.status}
                  </span>
                  <p className="mt-0.5 text-slate-400">
                    {u.createdAt.toLocaleDateString()}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Transactions & Recent Subscriptions */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-950">Recent Transactions</h2>
            <Link
              href="/admin/finance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              Finance view <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentTransactions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No transactions recorded yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 text-xs">
              {recentTransactions.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {t.description || t.category?.name || "Transaction"}
                    </p>
                    <p className="text-slate-500">
                      {t.user.name} · {t.occurredAt.toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`font-bold ${
                      t.type === "INCOME"
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {t.type === "INCOME" ? "+" : "−"}$
                    {Number(t.amount).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-950">
              Recent Subscriptions &amp; Activity
            </h2>
            <Link
              href="/admin/audit-logs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              Audit logs <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {recentSubscriptions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between py-2.5"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {s.user.name} — {s.plan.name}
                  </p>
                  <p className="text-slate-500">
                    {s.billingInterval} · {s.createdAt.toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    s.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700"
                      : s.status === "PENDING_APPROVAL"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {s.status.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
