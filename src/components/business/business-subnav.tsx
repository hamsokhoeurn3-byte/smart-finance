"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertTriangle, Boxes, Package, Store } from "lucide-react";
import { isBusinessSubnavTabActive } from "@/lib/business-inventory-ui";

const TABS = [
  { href: "/business", label: "Overview", icon: Store, exact: true },
  { href: "/business/products", label: "Products", icon: Package, exact: false },
  { href: "/business/inventory", label: "Inventory", icon: Boxes, exact: true },
  {
    href: "/business/inventory?tab=low-stock",
    label: "Low Stock",
    icon: AlertTriangle,
    exact: false,
    isLowStock: true,
  },
];

function BusinessSubnavLinks({
  canViewInventory,
  tabParam,
}: {
  canViewInventory: boolean;
  tabParam: string | null;
}) {
  const pathname = usePathname();

  const visibleTabs = TABS.filter(
    (t) => !t.href.startsWith("/business/inventory") || canViewInventory
  );

  return (
    <nav
      aria-label="Business Workspace navigation"
      className="mb-6 flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3"
    >
      {visibleTabs.map((tab) => {
        const Icon = tab.icon;
        const active = isBusinessSubnavTabActive(tab, pathname, tabParam);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              active
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

function BusinessSubnavWithParams({
  canViewInventory,
}: {
  canViewInventory: boolean;
}) {
  const searchParams = useSearchParams();
  return (
    <BusinessSubnavLinks
      canViewInventory={canViewInventory}
      tabParam={searchParams.get("tab")}
    />
  );
}

export function BusinessSubnav({
  canViewInventory,
}: {
  canViewInventory: boolean;
}) {
  return (
    <Suspense
      fallback={
        <BusinessSubnavLinks
          canViewInventory={canViewInventory}
          tabParam={null}
        />
      }
    >
      <BusinessSubnavWithParams canViewInventory={canViewInventory} />
    </Suspense>
  );
}
