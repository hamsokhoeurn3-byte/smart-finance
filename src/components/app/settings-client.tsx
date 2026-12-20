"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";

const CURRENCIES = [
  { code: "USD", label: "USD — US Dollar ($)" },
  { code: "KHR", label: "KHR — Cambodian Riel (៛)" },
  { code: "EUR", label: "EUR — Euro (€)" },
  { code: "GBP", label: "GBP — British Pound (£)" },
  { code: "SGD", label: "SGD — Singapore Dollar (S$)" },
  { code: "THB", label: "THB — Thai Baht (฿)" },
  { code: "JPY", label: "JPY — Japanese Yen (¥)" },
];

export function SettingsClient({
  user,
}: {
  user: { name: string; email: string; role: string; currency: string };
}) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [currency, setCurrency] = useState(user.currency);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), currency }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update settings.");
        return;
      }
      setSaved(true);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
          Preferences
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Update your profile name and display currency across the workspace.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="max-w-xl space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
      >
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {saved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Profile settings updated!
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Email (read-only)
          </label>
          <p className="mt-1.5 rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-sm text-slate-600">
            {user.email} · <span className="font-semibold text-indigo-600">{user.role}</span>
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Display Name
          </label>
          <input
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Display Currency
          </label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save changes
        </button>
      </form>
    </div>
  );
}
