import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAdminAudit, requireAdmin } from "@/lib/admin-auth";

const patchCategorySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  isSystem: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const { id } = await context.params;
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = patchCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category update." },
      { status: 400 }
    );
  }

  const nextName = parsed.data.name ?? existing.name;
  const nextType = parsed.data.type ?? existing.type;

  const collision = await prisma.category.findFirst({
    where: { id: { not: id }, name: nextName, type: nextType },
  });
  if (collision) {
    return NextResponse.json(
      { error: "Another category already uses this name and type." },
      { status: 409 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const cat = await tx.category.update({
      where: { id },
      data: {
        name: nextName,
        type: nextType,
        ...(parsed.data.isSystem !== undefined
          ? { isSystem: parsed.data.isSystem }
          : {}),
      },
      include: { _count: { select: { transactions: true } } },
    });
    await recordAdminAudit(
      {
        actorId: admin.id,
        action: "CATEGORY_UPDATED",
        targetType: "category",
        targetId: cat.id,
        summary: `Updated category "${existing.name}" -> "${cat.name}" (${cat.type})`,
        metadata: {
          before: { name: existing.name, type: existing.type },
          after: { name: cat.name, type: cat.type },
        },
      },
      tx
    );
    return cat;
  });

  return NextResponse.json({ category: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const { id } = await context.params;
  const existing = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { transactions: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }

  // Prevent invalidating financial history: block deletion if referenced by transactions or matching budgets
  if (existing._count.transactions > 0) {
    return NextResponse.json(
      {
        error: `Cannot delete "${existing.name}" because ${existing._count.transactions} transaction(s) reference it.`,
        code: "CATEGORY_IN_USE",
      },
      { status: 409 }
    );
  }

  const matchingBudgets = await prisma.budget.count({
    where: { name: existing.name },
  });
  if (matchingBudgets > 0) {
    return NextResponse.json(
      {
        error: `Cannot delete "${existing.name}" because ${matchingBudgets} budget(s) match this category name.`,
        code: "CATEGORY_IN_USE",
      },
      { status: 409 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.category.delete({ where: { id } });
    await recordAdminAudit(
      {
        actorId: admin.id,
        action: "CATEGORY_DELETED",
        targetType: "category",
        targetId: id,
        summary: `Deleted unused ${existing.type} category "${existing.name}"`,
      },
      tx
    );
  });

  return NextResponse.json({ deleted: true, id });
}
