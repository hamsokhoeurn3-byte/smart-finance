import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { blogCategorySchema, slugify } from "@/lib/blog";
import { requireAdmin } from "@/lib/blog-server";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const categories = await prisma.blogCategory.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { posts: true } },
    },
  });

  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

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

  const existing = await prisma.blogCategory.findFirst({
    where: {
      OR: [{ name: parsed.data.name }, { slug }],
    },
  });

  if (existing) {
    return NextResponse.json(
      { error: "A category with this name or slug already exists." },
      { status: 409 }
    );
  }

  const category = await prisma.blogCategory.create({
    data: {
      name: parsed.data.name,
      slug,
      description: parsed.data.description || null,
    },
    include: {
      _count: { select: { posts: true } },
    },
  });

  return NextResponse.json({ category }, { status: 201 });
}
