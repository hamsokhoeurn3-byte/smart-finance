"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpDown,
  Loader2,
  Search,
  Shield,
  UserCheck,
  UserX,
} from "lucide-react";
import {
  UserChangePlanModal,
  type PlanOptionItem,
} from "@/components/admin/user-change-plan-modal";

export interface AdminUserListItem {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  subscriptionId: string | null;
  currentPlanId: string | null;
  currentPlan: string;
  currentPlanSlug: string | null;
  subscriptionStatus: string;
  billingInterval: "MONTHLY" | "YEARLY" | null;
  subscriptionExpiresAt: string | null;
  grantType: "STANDARD" | "PAYMENT_VERIFIED" | "ADMIN_GRANTED" | null;
  accountCount: number;
  transactionCount: number;
}

export function UsersManagerClient({
  initialUsers,
  plans,
  currentAdminId,
}: {
  initialUsers: AdminUserListItem[];
  plans: PlanOptionItem[];
  currentAdminId: string;
}) {
  const [users, setUsers] = useState<AdminUserListItem[]>(initialUsers);
  const [changePlanTarget, setChangePlanTarget] =
    useState<AdminUserListItem | null>(null);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [plan, setPlan] = useState("");
  const [sort, setSort] = useState("createdAt_desc");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function loadUsers(opts?: {
    nextQ?: string;
    nextRole?: string;
    nextStatus?: string;
    nextPlan?: string;
    nextSort?: string;
    nextPage?: number;
  }) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const qv = opts?.nextQ ?? q;
      const rv = opts?.nextRole ?? role;
      const sv = opts?.nextStatus ?? status;
      const pv = opts?.nextPlan ?? plan;
      const sortv = opts?.nextSort ?? sort;
      const pg = opts?.nextPage ?? page;

      if (qv.trim()) params.set("q", qv.trim());
      if (rv) params.set("role", rv);
      if (sv) params.set("status", sv);
      if (pv) params.set("plan", pv);
      params.set("sort", sortv);
      params.set("page", String(pg));
      params.set("limit", "15");

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setUsers(data.users || []);
      setPage(data.pagination?.page || 1);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }

  async function quickUpdate(
    target: AdminUserListItem,
    patch: { role?: "USER" | "ADMIN"; status?: "ACTIVE" | "SUSPENDED" }
  ) {
    setBusyId(target.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Update failed." });
        return;
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id
            ? { ...u, role: data.user.role, status: data.user.status }
            : u
        )
      );
      setNotice({
        type: "success",
        text: `Updated ${target.email} (${data.user.role} · ${data.user.status}).`,
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
          User Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Search, inspect, suspend, reactivate, and manage user roles safely.
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadUsers({ nextPage: 1 });
        }}
        className="grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or email..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>

        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            loadUsers({ nextRole: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="">All roles</option>
          <option value="USER">USER</option>
          <option value="ADMIN">ADMIN</option>
        </select>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            loadUsers({ nextStatus: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
        </select>

        <select
          value={plan}
          onChange={(e) => {
            setPlan(e.target.value);
            loadUsers({ nextPlan: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="">All plans</option>
          {plans.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            loadUsers({ nextSort: e.target.value, nextPage: 1 });
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="createdAt_desc">Newest first</option>
          <option value="createdAt_asc">Oldest first</option>
          <option value="name_asc">Name A–Z</option>
          <option value="name_desc">Name Z–A</option>
        </select>
      </form>

      {/* Users Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3.5">User</th>
              <th className="px-4 py-3.5">Role &amp; Status</th>
              <th className="px-4 py-3.5">Plan</th>
              <th className="px-4 py-3.5">Accounts / Tx</th>
              <th className="px-4 py-3.5">Registered</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-500">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-500">
                  No users match your filters.
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const isSelf = u.id === currentAdminId;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/admin/users/${u.id}`}
                        className="font-bold text-slate-950 hover:text-indigo-700"
                      >
                        {u.name}
                      </Link>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            u.role === "ADMIN"
                              ? "bg-indigo-50 text-indigo-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {u.role}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            u.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {u.status}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-800">
                        {u.currentPlan}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {u.subscriptionStatus}
                        {u.subscriptionExpiresAt
                          ? ` · Exp ${new Date(u.subscriptionExpiresAt).toLocaleDateString()}`
                          : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-700">
                      {u.accountCount} acc · {u.transactionCount} tx
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/users/${u.id}`}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Details
                        </Link>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() =>
                                quickUpdate(u, {
                                  status:
                                    u.status === "ACTIVE"
                                      ? "SUSPENDED"
                                      : "ACTIVE",
                                })
                              }
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                                u.status === "ACTIVE"
                                  ? "border border-rose-200 text-rose-600 hover:bg-rose-50"
                                  : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              }`}
                            >
                              {u.status === "ACTIVE" ? (
                                <>
                                  <UserX className="h-3 w-3" /> Suspend
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3 w-3" /> Activate
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() =>
                                quickUpdate(u, {
                                  role: u.role === "ADMIN" ? "USER" : "ADMIN",
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                              <Shield className="h-3 w-3" />
                              {u.role === "ADMIN" ? "Demote" : "Make Admin"}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => setChangePlanTarget(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50/50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-100/70"
                        >
                          <ArrowUpDown className="h-3 w-3" />
                          Change Plan
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => loadUsers({ nextPage: page - 1 })}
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
            onClick={() => loadUsers({ nextPage: page + 1 })}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
      {/* Change Plan Modal */}
      {changePlanTarget && (
        <UserChangePlanModal
          target={changePlanTarget}
          plans={plans}
          onClose={() => setChangePlanTarget(null)}
          onSuccess={(snapshot, message) => {
            const targetId = changePlanTarget.id;
            setUsers((prev) =>
              prev.map((item) =>
                item.id === targetId ? { ...item, ...snapshot } : item
              )
            );
            setChangePlanTarget(null);
            setNotice({ type: "success", text: message });
          }}
        />
      )}
    </div>
  );
}
