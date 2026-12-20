"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Shield, UserCheck, UserX } from "lucide-react";

export function UserDetailActionsClient({
  userId,
  initialRole,
  initialStatus,
  isSelf,
}: {
  userId: string;
  initialRole: "USER" | "ADMIN";
  initialStatus: "ACTIVE" | "SUSPENDED";
  isSelf: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function applyUpdate(patch: {
    role?: "USER" | "ADMIN";
    status?: "ACTIVE" | "SUSPENDED";
  }) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Update failed." });
        return;
      }
      setNotice({ type: "success", text: "User updated and logged." });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (isSelf) {
    return (
      <p className="text-xs text-slate-500">
        Self-suspension and self-demotion are disabled for safety.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {notice && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs font-medium ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {notice.text}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            applyUpdate({
              status: initialStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
            })
          }
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
            initialStatus === "ACTIVE"
              ? "border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
              : "bg-emerald-600 text-white hover:bg-emerald-700"
          }`}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : initialStatus === "ACTIVE" ? (
            <UserX className="h-3.5 w-3.5" />
          ) : (
            <UserCheck className="h-3.5 w-3.5" />
          )}
          {initialStatus === "ACTIVE" ? "Suspend Account" : "Reactivate Account"}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            applyUpdate({
              role: initialRole === "ADMIN" ? "USER" : "ADMIN",
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
        >
          <Shield className="h-3.5 w-3.5" />
          {initialRole === "ADMIN" ? "Demote to USER" : "Promote to ADMIN"}
        </button>
      </div>
    </div>
  );
}
