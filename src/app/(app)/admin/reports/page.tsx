import { prisma } from "@/lib/prisma";

export default async function AdminReportsPage() {
  const [users, plans, subGroups, payments, transactions] = await Promise.all([
    prisma.user.findMany({
      select: { status: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        _count: {
          select: { subscriptions: { where: { status: "ACTIVE" } } },
        },
      },
    }),
    prisma.userSubscription.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.payment.findMany({
      select: { status: true, amount: true },
    }),
    prisma.transaction.findMany({
      where: { status: "COMPLETED" },
      include: { category: { select: { name: true } } },
      orderBy: { occurredAt: "asc" },
    }),
  ]);

  const activeUsers = users.filter((u) => u.status === "ACTIVE").length;
  const suspendedUsers = users.filter((u) => u.status === "SUSPENDED").length;
  const usersByMonth = new Map<string, number>();
  for (const u of users) {
    const key = `${u.createdAt.getFullYear()}-${String(
      u.createdAt.getMonth() + 1
    ).padStart(2, "0")}`;
    usersByMonth.set(key, (usersByMonth.get(key) || 0) + 1);
  }

  const subCounts = Object.fromEntries(
    subGroups.map((s) => [s.status, s._count._all])
  );

  let succeededPay = 0;
  let pendingPay = 0;
  let failedPay = 0;
  let verifiedRevenue = 0;
  for (const p of payments) {
    if (p.status === "SUCCEEDED") {
      succeededPay += 1;
      verifiedRevenue += Number(p.amount);
    } else if (p.status === "PENDING") {
      pendingPay += 1;
    } else if (p.status === "FAILED") {
      failedPay += 1;
    }
  }

  let totalIncome = 0;
  let totalExpenses = 0;
  const categoryMap = new Map<string, number>();
  const monthlyTx = new Map<
    string,
    { month: string; income: number; expenses: number; count: number }
  >();
  for (const tx of transactions) {
    const amt = Number(tx.amount);
    const key = `${tx.occurredAt.getFullYear()}-${String(
      tx.occurredAt.getMonth() + 1
    ).padStart(2, "0")}`;
    const entry = monthlyTx.get(key) || {
      month: key,
      income: 0,
      expenses: 0,
      count: 0,
    };
    entry.count += 1;
    if (tx.type === "INCOME") {
      totalIncome += amt;
      entry.income += amt;
    } else {
      totalExpenses += amt;
      entry.expenses += amt;
      const cat = tx.category?.name || "Uncategorized";
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + amt);
    }
    monthlyTx.set(key, entry);
  }

  const topCategories = Array.from(categoryMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
          Reports &amp; Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Calculation period: <strong>All-time recorded database history</strong>.
          Revenue includes verified <code>SUCCEEDED</code> payments only.
        </p>
      </div>

      {/* Payment & Revenue Analytics */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Verified Revenue
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            ${verifiedRevenue.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            From {succeededPay} succeeded payment(s) only
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Pending / Failed Payments
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {pendingPay} / {failedPay}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Excluded from revenue totals
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Users (Active / Suspended)
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-950">
            {users.length}{" "}
            <span className="text-sm font-medium text-slate-500">
              ({activeUsers} / {suspendedUsers})
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Platform Net Cash Flow
          </p>
          <p className="mt-2 text-2xl font-extrabold text-indigo-700">
            ${(totalIncome - totalExpenses).toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            +${totalIncome.toFixed(2)} / −${totalExpenses.toFixed(2)}
          </p>
        </div>
      </section>

      {/* Subscription & User Growth */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-bold text-slate-950">Subscription Analytics</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            {[
              ["Active", subCounts.ACTIVE || 0, "bg-emerald-50 text-emerald-700"],
              ["Pending", subCounts.PENDING_APPROVAL || 0, "bg-amber-50 text-amber-800"],
              ["Expired", subCounts.EXPIRED || 0, "bg-rose-50 text-rose-700"],
              ["Cancelled", subCounts.CANCELLED || 0, "bg-slate-100 text-slate-600"],
            ].map(([label, val, cls]) => (
              <div key={String(label)} className={`rounded-xl p-3 ${cls}`}>
                <p className="font-semibold">{label}</p>
                <p className="mt-1 text-xl font-extrabold">{val}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 space-y-2 text-xs">
            {plans.map((p) => (
              <div key={p.id} className="flex justify-between border-b border-slate-100 py-2">
                <span className="font-semibold text-slate-800">{p.name}</span>
                <span className="font-bold text-indigo-700">
                  {p._count.subscriptions} active user(s)
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-bold text-slate-950">New Users by Month</h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {Array.from(usersByMonth.entries()).map(([month, count]) => (
              <div key={month} className="flex justify-between py-2.5">
                <span className="font-semibold text-slate-700">{month}</span>
                <span className="font-bold text-slate-950">{count} user(s)</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Monthly Finance Trends & Spending by Category */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-bold text-slate-950">Monthly Transaction Trends</h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {Array.from(monthlyTx.values()).map((m) => (
              <div key={m.month} className="flex items-center justify-between py-2.5">
                <span className="font-semibold text-slate-800">
                  {m.month} ({m.count} tx)
                </span>
                <span>
                  <span className="font-semibold text-emerald-700">
                    +${m.income.toFixed(2)}
                  </span>{" "}
                  /{" "}
                  <span className="font-semibold text-rose-700">
                    −${m.expenses.toFixed(2)}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-bold text-slate-950">
            Platform Spending by Category
          </h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {topCategories.length === 0 ? (
              <p className="py-6 text-slate-500">No expense data yet.</p>
            ) : (
              topCategories.map((c) => (
                <div key={c.name} className="flex justify-between py-2.5">
                  <span className="font-semibold text-slate-800">{c.name}</span>
                  <span className="font-bold text-rose-700">
                    ${c.amount.toFixed(2)}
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
