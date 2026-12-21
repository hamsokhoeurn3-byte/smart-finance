import { getActiveBusinessContext } from "@/lib/business-page-context";
import { BusinessSubnav } from "@/components/business/business-subnav";

export default async function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getActiveBusinessContext();

  return (
    <div>
      {ctx.ok && (
        <BusinessSubnav
          canViewInventory={ctx.permissions.includes("inventory:view")}
        />
      )}
      {children}
    </div>
  );
}
