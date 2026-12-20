"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  FileText,
  Landmark,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

const ADMIN_LINKS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: Users, exact: false },
  { href: "/admin/finance", label: "Finance", icon: Landmark, exact: false },
  {
    href: "/admin/plans",
    label: "Plans & Subscriptions",
    icon: Sparkles,
    exact: false,
  },
  { href: "/admin/blog", label: "Blog", icon: FileText, exact: false },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, exact: false },
  { href: "/admin/settings", label: "Settings", icon: Settings, exact: false },
  {
    href: "/admin/audit-logs",
    label: "Audit Logs",
    icon: Activity,
    exact: false,
  },
];

export function AdminSubNav({
  adminName,
  adminEmail,
}: {
  adminName: string;
  adminEmail: string;
}) {
  const pathname = usePathname();

  return (
    <div className="mb-8 rounded-2xl border border-slate-200/90 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-extrabold tracking-tight text-slate-950">
              Smart Finance Admin Console
            </p>
            <p className="text-[11px] text-slate-500">
              Signed in as <strong className="text-slate-700">{adminName}</strong>{" "}
              ({adminEmail})
            </p>
          </div>
        </div>

        <form action="/api/auth/logout" method="post">
          <button
            type="submit"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            Sign out
          </button>
        </form>
      </div>

      <nav
        aria-label="Admin sections"
        className="flex gap-1 overflow-x-auto px-3 py-2"
      >
        {ADMIN_LINKS.map(({ href, label, icon: Icon, exact }) => {
          const active = exact
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
