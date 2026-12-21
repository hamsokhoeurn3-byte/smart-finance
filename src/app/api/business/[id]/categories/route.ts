import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  recordBusinessAudit,
  requireBusinessAccess,
} from "@/lib/business-auth";

const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters.")
    .max(100),
  description: z.string().trim().max(255).optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "products:view");
  if (!auth.ok) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const status = (searchParams.get("status") || "").trim().toUpperCase();

  const categories = await prisma.productCategory.findMany({
    where: {
      businessId: auth.business.id,
      ...(status === "ACTIVE" || status === "ARCHIVED"
        ? { status: status as "ACTIVE" | "ARCHIVED" }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { description: { contains: q } },
            ],
          }
        : {}),
    },
    include: { _count: { select: { products: true } } },
    orderBy: [{ status: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({
    categories: categories.map((c) => ({
      id: c.id,
      businessId: c.businessId,
      name: c.name,
      description: c.description,
      status: c.status,
      productCount: c._count.products,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "products:manage");
  if (!auth.ok) return auth.error;

  const body = await req.json().catch(() => ({}));
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category data." },
      { status: 400 }
    );
  }

  const existing = await prisma.productCategory.findUnique({
    where: {
      businessId_name: {
        businessId: auth.business.id,
        name: parsed.data.name,
      },
    },
  });
  if (existing) {
    return NextResponse.json(
      {
        error: "A product category with this name already exists.",
        code: "DUPLICATE_CATEGORY",
      },
      { status: 409 }
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const cat = await tx.productCategory.create({
      data: {
        businessId: auth.business.id,
        name: parsed.data.name,
        description: parsed.data.description || null,
        status: "ACTIVE",
      },
    });

    await recordBusinessAudit(
      {
        businessId: auth.business.id,
        actorId: auth.user.id,
        action: "PRODUCT_CATEGORY_CREATED",
        targetType: "product_category",
        targetId: cat.id,
        summary: `Created product category "${cat.name}"`,
      },
      tx
    );

    return cat;
  });

  return NextResponse.json(
    {
      category: {
        id: created.id,
        businessId: created.businessId,
        name: created.name,
        description: created.description,
        status: created.status,
        productCount: 0,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
