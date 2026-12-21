import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  recordBusinessAudit,
  requireBusinessAccess,
} from "@/lib/business-auth";

const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(255).nullable().optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; categoryId: string }> }
) {
  const { id, categoryId } = await context.params;
  const auth = await requireBusinessAccess(id, "products:manage");
  if (!auth.ok) return auth.error;

  const existing = await prisma.productCategory.findFirst({
    where: { id: categoryId, businessId: auth.business.id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Product category not found." },
      { status: 404 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category update." },
      { status: 400 }
    );
  }

  if (parsed.data.name && parsed.data.name !== existing.name) {
    const dup = await prisma.productCategory.findUnique({
      where: {
        businessId_name: {
          businessId: auth.business.id,
          name: parsed.data.name,
        },
      },
    });
    if (dup) {
      return NextResponse.json(
        { error: "Another category already uses this name.", code: "DUPLICATE_CATEGORY" },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const cat = await tx.productCategory.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description || null }
          : {}),
        ...(parsed.data.status !== undefined
          ? { status: parsed.data.status }
          : {}),
      },
      include: { _count: { select: { products: true } } },
    });

    await recordBusinessAudit(
      {
        businessId: auth.business.id,
        actorId: auth.user.id,
        action:
          parsed.data.status === "ARCHIVED"
            ? "PRODUCT_CATEGORY_ARCHIVED"
            : "PRODUCT_CATEGORY_UPDATED",
        targetType: "product_category",
        targetId: cat.id,
        summary: `Updated product category "${cat.name}" (${cat.status})`,
        metadata: {
          previous: { name: existing.name, status: existing.status },
          updated: { name: cat.name, status: cat.status },
        },
      },
      tx
    );

    return cat;
  });

  return NextResponse.json({
    category: {
      id: updated.id,
      businessId: updated.businessId,
      name: updated.name,
      description: updated.description,
      status: updated.status,
      productCount: updated._count.products,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
