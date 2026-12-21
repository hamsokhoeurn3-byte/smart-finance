export type InventoryTab = "overview" | "low-stock";

export interface BusinessSubnavTab {
  href: string;
  label: string;
  exact?: boolean;
  isLowStock?: boolean;
}

export interface LowStockEmptyState {
  kind: "no-active-products" | "none-low-stock";
  title: string;
  description: string;
  showCreateProductLink: boolean;
}

/**
 * Resolves the active Inventory tab from the URL `tab` query parameter.
 */
export function resolveInventoryTab(
  tabParam: string | null | undefined
): InventoryTab {
  return tabParam === "low-stock" ? "low-stock" : "overview";
}

/**
 * Returns the canonical URL for a given Inventory tab.
 */
export function getInventoryTabUrl(tab: InventoryTab): string {
  return tab === "low-stock"
    ? "/business/inventory?tab=low-stock"
    : "/business/inventory";
}

/**
 * Determines whether a BusinessSubnav tab should be highlighted as active
 * given the current pathname and `tab` query parameter.
 */
export function isBusinessSubnavTabActive(
  tab: Pick<BusinessSubnavTab, "href" | "exact" | "isLowStock">,
  pathname: string,
  tabParam: string | null | undefined
): boolean {
  const isLowStockQuery = tabParam === "low-stock";

  if (tab.isLowStock) {
    return pathname === "/business/inventory" && isLowStockQuery;
  }

  if (tab.href === "/business/inventory") {
    return pathname === "/business/inventory" && !isLowStockQuery;
  }

  if (tab.exact) {
    return pathname === tab.href;
  }

  return pathname === tab.href || pathname.startsWith(`${tab.href}/`);
}

/**
 * Distinguishes between a workspace with no active products vs. one where
 * active products exist and none are at or below their minimum stock threshold.
 */
export function getLowStockEmptyState(
  totalActiveSkus: number
): LowStockEmptyState {
  if (totalActiveSkus <= 0) {
    return {
      kind: "no-active-products",
      title: "No active products yet",
      description:
        "Create an active product with a minimum stock threshold to track low-stock alerts.",
      showCreateProductLink: true,
    };
  }

  return {
    kind: "none-low-stock",
    title: "No low-stock products",
    description:
      "All active products are above their minimum stock thresholds.",
    showCreateProductLink: false,
  };
}

export type InventoryRefreshResult =
  | {
      ok: true;
      summary: {
        totalActiveSkus: number;
        totalUnits: number;
        lowStockCount: number;
        totalValuationBase?: number;
      } | null;
      lowStockProducts: unknown[];
      movements: unknown[];
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Fetches latest inventory summary, low-stock list, and movements from the API,
 * returning a structured success/error result for the UI.
 */
export async function fetchInventoryRefresh(
  businessId: string,
  fetchImpl: typeof fetch = fetch
): Promise<InventoryRefreshResult> {
  try {
    const res = await fetchImpl(`/api/business/${businessId}/inventory`, {
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const serverMsg =
        typeof data?.error === "string" && data.error.trim().length > 0
          ? data.error.trim()
          : null;
      return {
        ok: false,
        error:
          serverMsg ?? `Failed to refresh inventory data (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      summary: data?.summary ?? null,
      lowStockProducts: Array.isArray(data?.lowStockProducts)
        ? data.lowStockProducts
        : [],
      movements: Array.isArray(data?.movements) ? data.movements : [],
    };
  } catch {
    return {
      ok: false,
      error:
        "Unable to reach the server while refreshing inventory. Please try again.",
    };
  }
}
