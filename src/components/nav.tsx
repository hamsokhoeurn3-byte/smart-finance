"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  CreditCard,
  FileBarChart2,
  Settings,
  ShieldCheck,
  FileText,
  Sparkles,
  Store,
  BadgeCheck,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

const PUBLIC_NAV_ITEMS = [
  { id: "home", label: "Home", href: "/#home", route: "/" },
  { id: "features", label: "Features", href: "/#features", route: "/features" },
  { id: "about", label: "About", href: "/#about", route: "/about" },
  { id: "pricing", label: "Pricing", href: "/#pricing", route: "/pricing" },
  { id: "blog", label: "Blog", href: "/#blog", route: "/blog" },
  { id: "contact", label: "Contact", href: "/#contact", route: "/contact" },
];

export function PublicNav() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [scrollActiveId, setScrollActiveId] = useState<string>("home");
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeId = isHome
    ? scrollActiveId
    : (PUBLIC_NAV_ITEMS.find(
        (item) =>
          item.route === pathname ||
          (item.route !== "/" && pathname.startsWith(`${item.route}/`))
      )?.id ?? "");

  // Scroll-spy + scroll progress bar
  useEffect(() => {
    const updateScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      setScrolled(scrollTop > 10);
      setScrollProgress(
        docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0
      );

      if (isHome) {
        // Determine which section is currently in view
        const offset = 140;
        let current = "home";
        for (const item of PUBLIC_NAV_ITEMS) {
          const el = document.getElementById(item.id);
          if (el) {
            const top = el.getBoundingClientRect().top + window.scrollY;
            if (scrollTop + offset >= top) {
              current = item.id;
            }
          }
        }
        // If near the very bottom of the page, highlight Contact
        if (
          docHeight > 0 &&
          scrollTop + window.innerHeight >=
            document.documentElement.scrollHeight - 40
        ) {
          current = "contact";
        }
        setScrollActiveId(current);
      }
    };

    const raf = requestAnimationFrame(updateScroll);
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, [isHome]);

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    id: string
  ) => {
    setMobileOpen(false);
    if (isHome) {
      const target = document.getElementById(id);
      if (target) {
        e.preventDefault();
        setScrollActiveId(id);
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", `#${id}`);
      }
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-300 ${
        scrolled
          ? "border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-md"
          : "border-slate-200/60 bg-white/80 backdrop-blur-sm"
      }`}
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
        {/* Brand */}
        <Link
          href="/#home"
          onClick={(e) => handleNavClick(e, "home")}
          className="group flex shrink-0 items-center"
        >
          <BrandLogo variant="light" />
        </Link>

        {/* All pages connected in one horizontal row with active mask color & underline */}
        <div className="hidden items-center gap-1 md:flex">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.id)}
                className={`relative rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-indigo-50/90 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                {item.label}
                {/* Animated active underline */}
                <span
                  className={`pointer-events-none absolute inset-x-2.5 -bottom-[15px] h-[3px] rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-300 ${
                    isActive
                      ? "scale-x-100 opacity-100"
                      : "scale-x-0 opacity-0"
                  }`}
                />
              </Link>
            );
          })}
        </div>

        {/* Auth actions */}
        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          <Link
            href="/login"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-600/30"
          >
            Get started
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-5 py-4 shadow-lg md:hidden">
          <div className="flex flex-col gap-1">
            {PUBLIC_NAV_ITEMS.map((item) => {
              const isActive = activeId === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.id)}
                  className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "border-l-4 border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="h-2 w-2 rounded-full bg-indigo-600" />
                  )}
                </Link>
              );
            })}
            <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-center text-sm font-medium text-slate-700"
              >
                Login
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white"
              >
                Get started
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Smooth scroll progress bar */}
      <div className="h-[2px] w-full bg-transparent">
        <div
          className="h-full bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500 transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>
    </header>
  );
}

const APP_NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/reports", label: "Reports", icon: FileBarChart2 },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/budgets", label: "Budgets", icon: PieChart },
  { href: "/accounts", label: "Accounts", icon: CreditCard },
  { href: "/subscription", label: "Subscription", icon: BadgeCheck },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppNav({ name, role }: { name: string; role: string }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = (
    <nav className="mt-6 grid gap-1.5 text-sm md:mt-8">
      <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
        Personal Finance
      </p>
      {APP_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium transition-all duration-150 ${
              active
                ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-inset ring-indigo-500/40"
                : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </Link>
        );
      })}

      <div className="mt-4 border-t border-slate-800 pt-4">
        <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
          Business Workspace
        </p>
        <Link
          href="/business"
          onClick={() => setMobileOpen(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium transition-all duration-150 ${
            pathname === "/business" || pathname.startsWith("/business/")
              ? "bg-emerald-600/20 text-emerald-300 ring-1 ring-inset ring-emerald-500/40"
              : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
          }`}
        >
          <Store className="h-4 w-4 shrink-0" />
          <span>Shop Workspace</span>
        </Link>
      </div>

      {role === "ADMIN" && (
        <>
          <Link
            href="/admin"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium transition-all duration-150 ${
              pathname === "/admin"
                ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-inset ring-indigo-500/40"
                : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Admin panel</span>
          </Link>
          <Link
            href="/admin/blog"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium transition-all duration-150 ${
              pathname.startsWith("/admin/blog")
                ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-inset ring-indigo-500/40"
                : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
            }`}
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span>Blog management</span>
          </Link>
          <Link
            href="/admin/plans"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium transition-all duration-150 ${
              pathname.startsWith("/admin/plans")
                ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-inset ring-indigo-500/40"
                : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Plan management</span>
          </Link>
        </>
      )}

      <form
        action="/api/auth/logout"
        method="post"
        className="mt-6 border-t border-slate-800 pt-4"
      >
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left font-medium text-rose-300 transition-colors hover:bg-rose-950/50 hover:text-rose-200">
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </form>
    </nav>
  );

  return (
    <>
      {/* Sticky Mobile Top Header & Drawer */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 px-4 py-3 text-white backdrop-blur-md md:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="group flex items-center"
          >
            <BrandLogo variant="dark" />
          </Link>
          <button
            type="button"
            aria-label="Toggle app menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 text-slate-200 hover:bg-slate-900"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileOpen && (
          <div className="mt-3 max-h-[80vh] overflow-y-auto border-t border-slate-800 pb-2">
            <p className="mt-3 truncate text-xs text-slate-400">
              {name} · <span className="text-indigo-400">{role}</span>
            </p>
            {navLinks}
          </div>
        )}
      </header>

      {/* Sticky Desktop Sidebar */}
      <aside className="hidden shrink-0 flex-col border-r border-slate-800/80 bg-slate-950 p-5 text-white md:sticky md:top-0 md:flex md:h-screen md:w-64 md:overflow-y-auto">
        <Link href="/dashboard" className="group flex items-center">
          <BrandLogo variant="dark" />
        </Link>
        <p className="mt-2.5 truncate text-xs text-slate-400">
          {name} · <span className="text-indigo-400">{role}</span>
        </p>
        {navLinks}
      </aside>
    </>
  );
}
