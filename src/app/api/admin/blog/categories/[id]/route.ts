import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { blogCategorySchema, slugify } from "@/lib/blog";
import { requireAdmin } from "@/lib/blog-server";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.blogCategory.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = blogCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category data." },
      { status: 400 }
    );
  }

  const slug = slugify(parsed.data.slug || parsed.data.name);
  if (!slug) {
    return NextResponse.json({ error: "Invalid category slug." }, { status: 400 });
  }

  const collision = await prisma.blogCategory.findFirst({
    where: {
      id: { not: id },
      OR: [{ name: parsed.data.name }, { slug }],
    },
  });
  if (collision) {
    return NextResponse.json(
      { error: "Another category already uses this name or slug." },
      { status: 409 }
    );
  }

  const category = await prisma.blogCategory.update({
    where: { id },
    data: {
      name: parsed.data.name,
      slug,
      description: parsed.data.description ?? null,
    },
    include: {
      _count: { select: { posts: true } },
    },
  });

  return NextResponse.json({ category });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.blogCategory.findUnique({
    where: { id },
    include: { _count: { select: { posts: true } } },
  });

  if (!existing) {
    return NextResponse.json({ error: "Category not found." }, { status: 404 });
  }

  if (existing._count.posts > 0) {
    return NextResponse.json(
      {
        error: `Cannot delete "${existing.name}" because ${existing._count.posts} article(s) still use it. Reassign those articles first.`,
      },
      { status: 409 }
    );
  }

  await prisma.blogCategory.delete({ where: { id } });
  return NextResponse.json({ deleted: true, id });
}
