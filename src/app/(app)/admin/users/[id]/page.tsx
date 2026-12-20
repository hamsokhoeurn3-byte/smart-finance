import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UserDetailActionsClient } from "@/components/admin/user-detail-actions-client";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await getCurrentUser();
  if (!admin) return null;

  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      suspendedAt: true,
      currency: true,
      createdAt: true,
      subscriptions: {
        include: { plan: { select: { name: true, slug: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      accounts: { orderBy: { createdAt: "desc" } },
      budgets: { orderBy: [{ year: "desc" }, { month: "desc" }], take: 15 },
      transactions: {
        include: { category: { select: { name: true } } },
        orderBy: { occurredAt: "desc" },
        take: 20,
      },
      payments: {
        include: { plan: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
  });

  if (!user) notFound();

  const totals = await prisma.transaction.groupBy({
    by: ["type"],
    where: { userId: id, status: "COMPLETED" },
    _sum: { amount: true },
  });
  const income = Number(
    totals.find((t) => t.type === "INCOME")?._sum.amount || 0
  );
  const expenses = Number(
    totals.find((t) => t.type === "EXPENSE")?._sum.amount || 0
  );

  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Users
      </Link>

      {/* Profile & Actions */}
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-950">
              {user.name}
            </h1>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
              {user.role}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                user.status === "ACTIVE"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {user.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">{user.email}</p>
          <p className="mt-1 text-xs text-slate-400">
            Currency: {user.currency} · Registered{" "}
            {user.createdAt.toLocaleString()}
          </p>
        </div>

        <UserDetailActionsClient
          userId={user.id}
          initialRole={user.role}
          initialStatus={user.status}
          isSelf={admin.id === user.id}
        />
      </section>

      {/* Financial Summary (Read-Only Oversight) */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Total Income</p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            ${income.toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Total Expenses</p>
          <p className="mt-2 text-2xl font-extrabold text-rose-700">
            ${expenses.toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Net Cash Flow</p>
          <p className="mt-2 text-2xl font-extrabold text-indigo-700">
            ${(income - expenses).toFixed(2)}
          </p>
        </div>
      </section>

      {/* Subscriptions & Accounts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-bold text-slate-950">
            Subscriptions ({user.subscriptions.length})
          </h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {user.subscriptions.map((s) => (
              <div key={s.id} className="flex justify-between py-2.5">
                <div>
                  <p className="font-semibold text-slate-900">
                    {s.plan.name} ({s.billingInterval})
                  </p>
                  <p className="text-slate-500">
                    Started{" "}
                    {s.startsAt ? s.startsAt.toLocaleDateString() : "—"}
                    {s.expiresAt
                      ? ` · Expires ${s.expiresAt.toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
                <span className="font-bold text-slate-700">{s.status}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-bold text-slate-950">
            Financial Accounts ({user.accounts.length}) · Read-Only
          </h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {user.accounts.length === 0 ? (
              <p className="py-4 text-slate-500">No accounts.</p>
            ) : (
              user.accounts.map((a) => (
                <div key={a.id} className="flex justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-slate-900">{a.name}</p>
                    <p className="text-slate-500">{a.type}</p>
                  </div>
                  <span className="font-bold text-slate-900">
                    {Number(a.balance).toFixed(2)} {a.currency}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Budgets & Payments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-bold text-slate-950">
            Budgets ({user.budgets.length}) · Read-Only
          </h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {user.budgets.length === 0 ? (
              <p className="py-4 text-slate-500">No budgets.</p>
            ) : (
              user.budgets.map((b) => (
                <div key={b.id} className="flex justify-between py-2.5">
                  <span className="font-semibold text-slate-900">
                    {b.name} ({b.month}/{b.year})
                  </span>
                  <span className="font-bold text-slate-700">
                    Limit: ${Number(b.amount).toFixed(2)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-bold text-slate-950">
            Payment History ({user.payments.length})
          </h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {user.payments.length === 0 ? (
              <p className="py-4 text-slate-500">No payment records.</p>
            ) : (
              user.payments.map((p) => (
                <div key={p.id} className="flex justify-between py-2.5">
                  <span>
                    {p.plan.name} ({p.billingInterval}) · {p.provider}
                  </span>
                  <span className="font-bold">
                    ${Number(p.amount).toFixed(2)} · {p.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
