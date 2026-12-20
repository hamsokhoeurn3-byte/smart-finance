"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Save, ShieldAlert } from "lucide-react";

interface SystemSettingsData {
  appName: string;
  supportEmail: string;
  defaultCurrency: string;
  defaultTimezone: string;
  registrationEnabled: boolean;
  maintenanceMode: boolean;
}

export function SystemSettingsClient({
  initialSettings,
}: {
  initialSettings: SystemSettingsData;
}) {
  const [form, setForm] = useState<SystemSettingsData>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update settings.");
        return;
      }
      setForm(data.settings);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
          System Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage non-secret global configuration. All updates are recorded in
          Admin Audit Logs.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p>
          Secrets, database credentials, and JWT signing keys are managed only
          through server environment variables and are never displayed or stored
          in System Settings. <strong>ABA PayWay: Not yet configured.</strong>
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-2xl space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
      >
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {saved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            System settings saved and logged!
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Application Name
            </label>
            <input
              required
              minLength={2}
              maxLength={80}
              value={form.appName}
              onChange={(e) => setForm((f) => ({ ...f, appName: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Support Email
            </label>
            <input
              required
              type="email"
              value={form.supportEmail}
              onChange={(e) =>
                setForm((f) => ({ ...f, supportEmail: e.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Default Currency
            </label>
            <select
              value={form.defaultCurrency}
              onChange={(e) =>
                setForm((f) => ({ ...f, defaultCurrency: e.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            >
              {["USD", "KHR", "EUR", "GBP", "SGD", "THB", "JPY"].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Default Timezone
            </label>
            <input
              required
              value={form.defaultTimezone}
              onChange={(e) =>
                setForm((f) => ({ ...f, defaultTimezone: e.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl bg-slate-50 p-4 text-xs font-semibold text-slate-700">
          <label className="flex cursor-pointer items-center justify-between">
            <span>Public Registration Flag</span>
            <input
              type="checkbox"
              checked={form.registrationEnabled}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  registrationEnabled: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-indigo-600"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span>Maintenance Notice Flag (does not lock out admins)</span>
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) =>
                setForm((f) => ({ ...f, maintenanceMode: e.target.checked }))
              }
              className="h-4 w-4 accent-indigo-600"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save System Settings
        </button>
      </form>
    </div>
  );
}
