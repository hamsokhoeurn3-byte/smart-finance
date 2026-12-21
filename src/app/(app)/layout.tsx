import Link from "next/link";
import { redirect } from "next/navigation";
import { CreditCard, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { AppNav } from "@/components/nav";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-slate-50/50 md:flex">
      <AppNav name={user.name} role={user.role} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Desktop Top Header */}
        <header className="sticky top-0 z-30 hidden items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-10 py-3.5 backdrop-blur-md md:flex">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {user.name}
            </p>
            <p className="truncate text-xs text-slate-500">
              {user.email} ·{" "}
              <span className="font-semibold text-indigo-600">{user.role}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/accounts"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Accounts
            </Link>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add transaction
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-5 md:p-10">{children}</main>
      </div>
    </div>
  );
}
