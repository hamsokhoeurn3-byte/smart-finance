import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const categorySlug = (searchParams.get("category") || "").trim();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(24, Math.max(1, Number.parseInt(searchParams.get("limit") || "6", 10) || 6));

  const where = {
    status: "PUBLISHED" as const,
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q } },
            { excerpt: { contains: q } },
            { authorName: { contains: q } },
          ],
        }
      : {}),
  };

  const [total, posts, categories, featured] = await Promise.all([
    prisma.blogPost.count({ where }),
    prisma.blogPost.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.blogCategory.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        _count: {
          select: {
            posts: { where: { status: "PUBLISHED" } },
          },
        },
      },
    }),
    !q && !categorySlug && page === 1
      ? prisma.blogPost.findFirst({
          where: { status: "PUBLISHED", isFeatured: true },
          include: {
            category: { select: { id: true, name: true, slug: true } },
          },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        })
      : Promise.resolve(null),
  ]);

  return NextResponse.json({
    featured,
    posts,
    categories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: page * limit < total,
    },
  });
}
