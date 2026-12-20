import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  blogPostSchema,
  estimateReadingTime,
  sanitizeBlogHtml,
  slugify,
} from "@/lib/blog";
import { requireAdmin } from "@/lib/blog-server";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const status = searchParams.get("status");
  const categoryId = (searchParams.get("categoryId") || "").trim();

  const where = {
    ...(status === "DRAFT" || status === "PUBLISHED"
      ? { status: status as "DRAFT" | "PUBLISHED" }
      : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q } },
            { slug: { contains: q } },
            { authorName: { contains: q } },
          ],
        }
      : {}),
  };

  const [posts, totalArticles, publishedArticles, draftArticles, totalCategories] =
    await Promise.all([
      prisma.blogPost.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
        orderBy: [{ updatedAt: "desc" }],
      }),
      prisma.blogPost.count(),
      prisma.blogPost.count({ where: { status: "PUBLISHED" } }),
      prisma.blogPost.count({ where: { status: "DRAFT" } }),
      prisma.blogCategory.count(),
    ]);

  return NextResponse.json({
    stats: {
      totalArticles,
      publishedArticles,
      draftArticles,
      totalCategories,
    },
    posts,
  });
}

export async function POST(req: Request) {
  const { user, error } = await requireAdmin();
  if (error || !user) return error!;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = blogPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid article data." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const slug = slugify(data.slug || data.title);
  if (!slug) {
    return NextResponse.json(
      { error: "Unable to generate a valid URL slug." },
      { status: 400 }
    );
  }

  const [existingSlug, category] = await Promise.all([
    prisma.blogPost.findUnique({ where: { slug } }),
    prisma.blogCategory.findUnique({ where: { id: data.categoryId } }),
  ]);

  if (existingSlug) {
    return NextResponse.json(
      { error: "An article with this URL slug already exists." },
      { status: 409 }
    );
  }
  if (!category) {
    return NextResponse.json(
      { error: "Selected category does not exist." },
      { status: 400 }
    );
  }

  const cleanContent = sanitizeBlogHtml(data.content);
  const readingTimeMinutes = estimateReadingTime(cleanContent);
  const publishedAt =
    data.publishedAt && data.publishedAt.length > 0
      ? new Date(data.publishedAt)
      : data.status === "PUBLISHED"
        ? new Date()
        : null;

  if (publishedAt && Number.isNaN(publishedAt.getTime())) {
    return NextResponse.json(
      { error: "Invalid publication date." },
      { status: 400 }
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    if (data.isFeatured) {
      await tx.blogPost.updateMany({
        where: { isFeatured: true },
        data: { isFeatured: false },
      });
    }
    return tx.blogPost.create({
      data: {
        title: data.title,
        slug,
        excerpt: data.excerpt,
        content: cleanContent,
        featuredImage: data.featuredImage || null,
        categoryId: data.categoryId,
        authorId: user.id,
        authorName: data.authorName,
        status: data.status,
        isFeatured: data.isFeatured,
        readingTimeMinutes,
        seoTitle: data.seoTitle || null,
        seoDescription: data.seoDescription || null,
        publishedAt,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });
  });

  return NextResponse.json({ post: created }, { status: 201 });
}
