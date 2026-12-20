"use client";

import { useState } from "react";
import { Loader2, Search } from "lucide-react";

interface AuditLogItem {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  summary: string;
  createdAt: string;
  actor: { id: string; name: string; email: string } | null;
}

export function AuditLogsClient({
  initialLogs,
  admins,
}: {
  initialLogs: AuditLogItem[];
  admins: Array<{ id: string; name: string; email: string }>;
}) {
  const [logs, setLogs] = useState<AuditLogItem[]>(initialLogs);
  const [q, setQ] = useState("");
  const [actorId, setActorId] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  async function fetchLogs(nextPage = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (actorId) params.set("actorId", actorId);
      if (action.trim()) params.set("action", action.trim());
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      params.set("page", String(nextPage));
      params.set("limit", "20");

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setLogs(data.logs || []);
      setPage(data.pagination?.page || 1);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
          Admin Audit Logs
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Immutable log of administrative actions. Secrets and credentials are
          automatically redacted.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchLogs(1);
        }}
        className="grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6"
      >
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search summary or target..."
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <select
          value={actorId}
          onChange={(e) => setActorId(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="">All administrators</option>
          {admins.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.email})
            </option>
          ))}
        </select>
        <input
          value={action}
          onChange={(e) => setAction(e.target.value)}
          placeholder="Exact action (e.g. USER_SUSPENDED)"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <table className="w-full min-w-[740px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500">
              <th className="px-5 py-3">Timestamp</th>
              <th className="px-4 py-3">Administrator</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-5 py-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-500">
                  No audit log entries match your filters.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 whitespace-nowrap text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    {log.actor ? (
                      <>
                        <p className="font-semibold text-slate-900">
                          {log.actor.name}
                        </p>
                        <p className="text-slate-500">{log.actor.email}</p>
                      </>
                    ) : (
                      <span className="text-slate-400">System</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {log.targetType}
                    {log.targetId ? ` (${log.targetId.slice(0, 10)}…)` : ""}
                  </td>
                  <td className="px-5 py-3 text-slate-700">{log.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => fetchLogs(page - 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-slate-500">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => fetchLogs(page + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
