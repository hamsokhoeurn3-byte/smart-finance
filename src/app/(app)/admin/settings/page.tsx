import { prisma } from "@/lib/prisma";
import { SystemSettingsClient } from "@/components/admin/system-settings-client";

export default async function AdminSettingsPage() {
  const rows = await prisma.systemSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));

  return (
    <SystemSettingsClient
      initialSettings={{
        appName: map.get("appName") ?? "Smart Finance",
        supportEmail: map.get("supportEmail") ?? "hamsokhoeurn3@gmail.com",
        defaultCurrency: map.get("defaultCurrency") ?? "USD",
        defaultTimezone: map.get("defaultTimezone") ?? "UTC",
        registrationEnabled: map.has("registrationEnabled")
          ? map.get("registrationEnabled") === "true"
          : true,
        maintenanceMode: map.has("maintenanceMode")
          ? map.get("maintenanceMode") === "true"
          : false,
      }}
    />
  );
}
