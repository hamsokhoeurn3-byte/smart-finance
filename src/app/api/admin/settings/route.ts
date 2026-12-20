import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAdminAudit, requireAdmin } from "@/lib/admin-auth";

const DEFAULT_SETTINGS = {
  appName: "Smart Finance",
  supportEmail: "hamsokhoeurn3@gmail.com",
  defaultCurrency: "USD",
  defaultTimezone: "UTC",
  registrationEnabled: true,
  maintenanceMode: false,
};

const settingsSchema = z.object({
  appName: z.string().trim().min(2).max(80).optional(),
  supportEmail: z.string().trim().email().max(190).optional(),
  defaultCurrency: z
    .enum(["USD", "EUR", "GBP", "KHR", "JPY", "SGD", "THB"])
    .optional(),
  defaultTimezone: z.string().trim().min(2).max(60).optional(),
  registrationEnabled: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
});

const ALLOWED_KEYS = Object.keys(DEFAULT_SETTINGS) as Array<
  keyof typeof DEFAULT_SETTINGS
>;

async function loadSystemSettings() {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: ALLOWED_KEYS } },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    appName: map.get("appName") ?? DEFAULT_SETTINGS.appName,
    supportEmail: map.get("supportEmail") ?? DEFAULT_SETTINGS.supportEmail,
    defaultCurrency:
      map.get("defaultCurrency") ?? DEFAULT_SETTINGS.defaultCurrency,
    defaultTimezone:
      map.get("defaultTimezone") ?? DEFAULT_SETTINGS.defaultTimezone,
    registrationEnabled: map.has("registrationEnabled")
      ? map.get("registrationEnabled") === "true"
      : DEFAULT_SETTINGS.registrationEnabled,
    maintenanceMode: map.has("maintenanceMode")
      ? map.get("maintenanceMode") === "true"
      : DEFAULT_SETTINGS.maintenanceMode,
  };
}

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const settings = await loadSystemSettings();
  return NextResponse.json({
    settings,
    integrations: {
      abaPayWay: "NOT_CONFIGURED",
      databaseEngine: "MySQL 8.4 (InnoDB)",
    },
  });
}

export async function PATCH(req: Request) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const body = await req.json().catch(() => ({}));
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid system settings." },
      { status: 400 }
    );
  }

  const updates = Object.entries(parsed.data).filter(
    ([, v]) => v !== undefined
  );
  if (updates.length === 0) {
    return NextResponse.json(
      { error: "No valid settings provided." },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    for (const [key, val] of updates) {
      await tx.systemSetting.upsert({
        where: { key },
        update: { value: String(val), updatedById: admin.id },
        create: { key, value: String(val), updatedById: admin.id },
      });
    }

    await recordAdminAudit(
      {
        actorId: admin.id,
        action: "SYSTEM_SETTINGS_UPDATED",
        targetType: "system_setting",
        summary: `Updated system settings: ${updates.map(([k]) => k).join(", ")}`,
        metadata: parsed.data,
      },
      tx
    );
  });

  const settings = await loadSystemSettings();
  return NextResponse.json({ settings });
}
