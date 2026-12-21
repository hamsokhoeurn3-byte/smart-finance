import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  BUSINESS_ROLE_PERMISSIONS,
  requireBusinessAccess,
} from "@/lib/business-auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "business:view_members");
  if (!auth.ok) return auth.error;

  const members = await prisma.businessMember.findMany({
    where: { businessId: auth.business.id },
    include: {
      user: { select: { id: true, name: true, email: true, status: true } },
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({
    members: members.map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      userStatus: m.user.status,
      role: m.role,
      status: m.status,
      permissions: BUSINESS_ROLE_PERMISSIONS[m.role],
      createdAt: m.createdAt.toISOString(),
    })),
  });
}
