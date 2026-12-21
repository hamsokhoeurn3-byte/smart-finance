import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  fetchInventoryRefresh,
  getInventoryTabUrl,
  getLowStockEmptyState,
  isBusinessSubnavTabActive,
  resolveInventoryTab,
} from "../src/lib/business-inventory-ui";

const SUBNAV_TABS = [
  { href: "/business", label: "Overview", exact: true },
  { href: "/business/products", label: "Products", exact: false },
  { href: "/business/inventory", label: "Inventory", exact: true },
  {
    href: "/business/inventory?tab=low-stock",
    label: "Low Stock",
    exact: false,
    isLowStock: true,
  },
] as const;

describe("Business Workspace Low Stock — Tab & URL Synchronization", () => {
  it("resolves direct URL access and browser refresh query params", () => {
    assert.equal(resolveInventoryTab("low-stock"), "low-stock");
    assert.equal(resolveInventoryTab(null), "overview");
    assert.equal(resolveInventoryTab(undefined), "overview");
    assert.equal(resolveInventoryTab("overview"), "overview");
    assert.equal(resolveInventoryTab("unexpected"), "overview");
  });

  it("maps Inventory -> Low Stock and Low Stock -> Inventory URLs cleanly", () => {
    assert.equal(
      getInventoryTabUrl("low-stock"),
      "/business/inventory?tab=low-stock"
    );
    assert.equal(getInventoryTabUrl("overview"), "/business/inventory");
  });

  it("derives InventoryClient tab state from URL searchParams without stale useState", () => {
    const clientSource = readFileSync(
      path.resolve("src/components/business/inventory-client.tsx"),
      "utf8"
    );
    assert.match(clientSource, /useSearchParams\(\)/);
    assert.match(clientSource, /useRouter\(\)/);
    assert.match(clientSource, /resolveInventoryTab\(urlTabParam\)/);
    assert.doesNotMatch(clientSource, /useState<InventoryTab>\(initialTab\)/);
    assert.match(clientSource, /router\.replace\(getInventoryTabUrl\(nextTab\)/);
  });
});

describe("Business Workspace Subnav — Active Navigation Highlighting", () => {
  it("highlights Inventory (and NOT Low Stock) on /business/inventory", () => {
    const activeLabels = SUBNAV_TABS.filter((t) =>
      isBusinessSubnavTabActive(t, "/business/inventory", null)
    ).map((t) => t.label);
    assert.deepEqual(activeLabels, ["Inventory"]);
  });

  it("highlights Low Stock (and NOT Inventory) on /business/inventory?tab=low-stock", () => {
    const activeLabels = SUBNAV_TABS.filter((t) =>
      isBusinessSubnavTabActive(t, "/business/inventory", "low-stock")
    ).map((t) => t.label);
    assert.deepEqual(activeLabels, ["Low Stock"]);
  });

  it("switches highlight cleanly when navigating Inventory -> Low Stock -> Inventory", () => {
    const inventoryTab = SUBNAV_TABS[2];
    const lowStockTab = SUBNAV_TABS[3];

    // Step 1: On Inventory
    assert.equal(
      isBusinessSubnavTabActive(inventoryTab, "/business/inventory", null),
      true
    );
    assert.equal(
      isBusinessSubnavTabActive(lowStockTab, "/business/inventory", null),
      false
    );

    // Step 2: Navigate to Low Stock (?tab=low-stock)
    assert.equal(
      isBusinessSubnavTabActive(inventoryTab, "/business/inventory", "low-stock"),
      false
    );
    assert.equal(
      isBusinessSubnavTabActive(lowStockTab, "/business/inventory", "low-stock"),
      true
    );

    // Step 3: Navigate back to Inventory
    assert.equal(
      isBusinessSubnavTabActive(inventoryTab, "/business/inventory", null),
      true
    );
    assert.equal(
      isBusinessSubnavTabActive(lowStockTab, "/business/inventory", null),
      false
    );
  });

  it("keeps Overview and Products highlighting unaffected", () => {
    assert.deepEqual(
      SUBNAV_TABS.filter((t) =>
        isBusinessSubnavTabActive(t, "/business", null)
      ).map((t) => t.label),
      ["Overview"]
    );
    assert.deepEqual(
      SUBNAV_TABS.filter((t) =>
        isBusinessSubnavTabActive(t, "/business/products/abc123", "low-stock")
      ).map((t) => t.label),
      ["Products"]
    );
  });

  it("removes hardcoded inactive Low Stock logic from BusinessSubnav", () => {
    const subnavSource = readFileSync(
      path.resolve("src/components/business/business-subnav.tsx"),
      "utf8"
    );
    assert.doesNotMatch(subnavSource, /tab\.isLowStock\s*\?\s*false/);
    assert.match(subnavSource, /useSearchParams\(\)/);
    assert.match(subnavSource, /isBusinessSubnavTabActive/);
  });
});

describe("Business Workspace Low Stock — Empty, Loading & Error States", () => {
  it("distinguishes between no active products and active products above threshold", () => {
    const noProducts = getLowStockEmptyState(0);
    assert.equal(noProducts.kind, "no-active-products");
    assert.equal(noProducts.showCreateProductLink, true);
    assert.match(noProducts.title, /No active products/i);

    const healthyProducts = getLowStockEmptyState(5);
    assert.equal(healthyProducts.kind, "none-low-stock");
    assert.equal(healthyProducts.showCreateProductLink, false);
    assert.match(healthyProducts.description, /above their minimum stock/i);
  });

  it("handles successful inventory refresh response", async () => {
    let requestedUrl = "";
    const mockFetch: typeof fetch = async (input) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          summary: { totalActiveSkus: 3, totalUnits: 12, lowStockCount: 1 },
          lowStockProducts: [{ id: "p1", name: "Milk", stockQty: 2, minStock: 5 }],
          movements: [{ id: "m1" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const res = await fetchInventoryRefresh("biz_123", mockFetch);
    assert.equal(requestedUrl, "/api/business/biz_123/inventory");
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.summary?.lowStockCount, 1);
      assert.equal(res.lowStockProducts.length, 1);
      assert.equal(res.movements.length, 1);
    }
  });

  it("returns server error message when inventory API returns HTTP error", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ error: "Access denied to business." }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });

    const res = await fetchInventoryRefresh("biz_123", mockFetch);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, "Access denied to business.");
    }
  });

  it("returns fallback HTTP error message when API body has no error field", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response("Internal Server Error", { status: 500 });

    const res = await fetchInventoryRefresh("biz_123", mockFetch);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.match(res.error, /HTTP 500/);
    }
  });

  it("returns friendly error message when network request throws", async () => {
    const mockFetch: typeof fetch = async () => {
      throw new Error("ECONNREFUSED");
    };

    const res = await fetchInventoryRefresh("biz_123", mockFetch);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.match(res.error, /Unable to reach the server/i);
    }
  });
});
