import { NextResponse } from "next/server";
import type { Prisma, PrismaClient } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type DbClient = PrismaClient | Prisma.TransactionClient;

const SENSITIVE_KEY_PATTERN =
  /pass(word|hash)?|secret|token|cookie|authorization|auth[_-]?header|api[_-]?key|credential|private[_-]?key|jwt|session/i;
const BEARER_PATTERN = /^Bearer\s+.+/i;
const JWT_PATTERN = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

/**
 * Recursively redacts secrets across nested objects and arrays.
 * Ensures passwords, hashes, JWTs, cookies, authorization headers, API keys,
 * and credentials can never be persisted in AdminAuditLog.
 */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[MAX_DEPTH]";
  if (value === null || value === undefined) return value;

  if (typeof value === "string") {
    if (BEARER_PATTERN.test(value.trim()) || JWT_PATTERN.test(value.trim())) {
      return "[REDACTED]";
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, depth + 1));
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSecrets(v, depth + 1);
      }
    }
    return out;
  }

  return value;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (user.status !== "ACTIVE") {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Account is suspended." },
        { status: 403 }
      ),
    };
  }
  if (user.role !== "ADMIN") {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Forbidden: Admin access required." },
        { status: 403 }
      ),
    };
  }
  return { user, error: null };
}

export async function recordAdminAudit(
  params: {
    actorId: string | null;
    action: string;
    targetType: string;
    targetId?: string | null;
    summary: string;
    metadata?: unknown;
  },
  client: DbClient = prisma
) {
  const safeMetadata =
    params.metadata !== undefined
      ? JSON.stringify(redactSecrets(params.metadata))
      : null;

  return client.adminAuditLog.create({
    data: {
      actorId: params.actorId,
      action: params.action.slice(0, 80),
      targetType: params.targetType.slice(0, 50),
      targetId: params.targetId ? params.targetId.slice(0, 191) : null,
      summary: params.summary.slice(0, 255),
      metadataJson: safeMetadata,
    },
  });
}

function isRetryableLockError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  if (e.code === "P2034") return true;
  const msg = e.message || "";
  return (
    msg.includes("1213") ||
    msg.includes("1205") ||
    msg.toLowerCase().includes("deadlock") ||
    msg.toLowerCase().includes("lock wait timeout")
  );
}

/**
 * Concurrency-safe administrator user update (role / status / profile).
 * Locks all ACTIVE ADMIN rows + target user row in deterministic ORDER BY id ASC
 * inside an InnoDB transaction to prevent concurrent removal of the last active ADMIN.
 */
export async function updateAdminManagedUser(
  params: {
    actorId: string;
    targetUserId: string;
    name?: string;
    currency?: string;
    role?: "USER" | "ADMIN";
    status?: "ACTIVE" | "SUSPENDED";
    reason?: string;
  },
  client: PrismaClient = prisma
) {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await client.$transaction(async (tx) => {
        // Deterministic ORDER BY id ASC prevents deadlocks across concurrent admin updates
        const lockedRows = await tx.$queryRawUnsafe<
          Array<{ id: string; role: string; status: string }>
        >(
          "SELECT id, role, status FROM `user` WHERE (role = 'ADMIN' AND status = 'ACTIVE') OR id = ? ORDER BY id ASC FOR UPDATE",
          params.targetUserId
        );

        const targetRow = lockedRows.find((r) => r.id === params.targetUserId);
        if (!targetRow) {
          return {
            ok: false as const,
            status: 404,
            code: "USER_NOT_FOUND" as const,
            error: "User not found.",
          };
        }

        const nextRole = params.role ?? (targetRow.role as "USER" | "ADMIN");
        const nextStatus =
          params.status ?? (targetRow.status as "ACTIVE" | "SUSPENDED");

        // Block self-suspension and self-demotion
        if (params.actorId === params.targetUserId) {
          if (nextStatus === "SUSPENDED") {
            return {
              ok: false as const,
              status: 400,
              code: "SELF_SUSPEND_FORBIDDEN" as const,
              error: "Administrators cannot suspend their own account.",
            };
          }
          if (nextRole !== "ADMIN") {
            return {
              ok: false as const,
              status: 400,
              code: "SELF_DEMOTE_FORBIDDEN" as const,
              error: "Administrators cannot demote their own account.",
            };
          }
        }

        // Last-active-admin invariant check (performed AFTER acquiring InnoDB row locks)
        const targetWasActiveAdmin =
          targetRow.role === "ADMIN" && targetRow.status === "ACTIVE";
        const targetWillBeActiveAdmin =
          nextRole === "ADMIN" && nextStatus === "ACTIVE";

        if (targetWasActiveAdmin && !targetWillBeActiveAdmin) {
          const otherActiveAdmins = lockedRows.filter(
            (r) =>
              r.id !== params.targetUserId &&
              r.role === "ADMIN" &&
              r.status === "ACTIVE"
          ).length;

          if (otherActiveAdmins < 1) {
            return {
              ok: false as const,
              status: 400,
              code: "LAST_ADMIN_PROTECTED" as const,
              error:
                "Cannot demote or suspend the last remaining active administrator.",
            };
          }
        }

        const now = new Date();
        const updated = await tx.user.update({
          where: { id: params.targetUserId },
          data: {
            ...(params.name !== undefined ? { name: params.name } : {}),
            ...(params.currency !== undefined
              ? { currency: params.currency }
              : {}),
            ...(params.role !== undefined ? { role: params.role } : {}),
            ...(params.status !== undefined
              ? {
                  status: params.status,
                  suspendedAt: params.status === "SUSPENDED" ? now : null,
                }
              : {}),
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            status: true,
            suspendedAt: true,
            currency: true,
            createdAt: true,
          },
        });

        await recordAdminAudit(
          {
            actorId: params.actorId,
            action:
              params.status === "SUSPENDED"
                ? "USER_SUSPENDED"
                : params.status === "ACTIVE" && targetRow.status === "SUSPENDED"
                  ? "USER_REACTIVATED"
                  : "USER_UPDATED",
            targetType: "user",
            targetId: updated.id,
            summary:
              params.reason ||
              `Updated user ${updated.email} (role=${updated.role}, status=${updated.status})`,
            metadata: {
              before: { role: targetRow.role, status: targetRow.status },
              after: {
                role: updated.role,
                status: updated.status,
                name: updated.name,
                currency: updated.currency,
              },
            },
          },
          tx
        );

        return { ok: true as const, user: updated };
      });
    } catch (err) {
      if (isRetryableLockError(err) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 40 * attempt));
        continue;
      }
      if (isRetryableLockError(err)) {
        return {
          ok: false as const,
          status: 409,
          code: "CONCURRENT_CONFLICT" as const,
          error:
            "Concurrent administrator update conflict. Please retry the operation.",
        };
      }
      throw err;
    }
  }

  return {
    ok: false as const,
    status: 409,
    code: "CONCURRENT_CONFLICT" as const,
    error: "Concurrent administrator update conflict. Please retry.",
  };
}
