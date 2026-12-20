import { prisma } from "@/lib/prisma";
import { AuditLogsClient } from "@/components/admin/audit-logs-client";

export default async function AdminAuditLogsPage() {
  const [logs, admins] = await Promise.all([
    prisma.adminAuditLog.findMany({
      include: { actor: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AuditLogsClient
      initialLogs={logs.map((l) => ({
        id: l.id,
        action: l.action,
        targetType: l.targetType,
        targetId: l.targetId,
        summary: l.summary,
        createdAt: l.createdAt.toISOString(),
        actor: l.actor,
      }))}
      admins={admins}
    />
  );
}
