import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAdminAudit, requireAdmin } from "@/lib/admin-auth";

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  type: z.enum(["INCOME", "EXPENSE"]),
  isSystem: z.boolean().default(true),
});

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const categories = await prisma.category.findMany({
    include: { _count: { select: { transactions: true } } },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const body = await req.json().catch(() => ({}));
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category data." },
      { status: 400 }
    );
  }

  const existing = await prisma.category.findUnique({
    where: {
      name_type: { name: parsed.data.name, type: parsed.data.type },
    },
  });
  if (existing) {
    return NextResponse.json(
      { error: "A category with this name and type already exists." },
      { status: 409 }
    );
  }

  const category = await prisma.$transaction(async (tx) => {
    const created = await tx.category.create({
      data: parsed.data,
      include: { _count: { select: { transactions: true } } },
    });
    await recordAdminAudit(
      {
        actorId: admin.id,
        action: "CATEGORY_CREATED",
        targetType: "category",
        targetId: created.id,
        summary: `Created ${created.type} category "${created.name}"`,
        metadata: { name: created.name, type: created.type },
      },
      tx
    );
    return created;
  });

  return NextResponse.json({ category }, { status: 201 });
}
