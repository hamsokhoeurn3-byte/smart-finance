import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  blogPostPatchSchema,
  estimateReadingTime,
  sanitizeBlogHtml,
  slugify,
} from "@/lib/blog";
import { requireAdmin } from "@/lib/blog-server";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const post = await prisma.blogPost.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });

  if (!post) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  return NextResponse.json({ post });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = blogPostPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update data." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  let nextSlug = existing.slug;
  if (data.slug !== undefined) {
    nextSlug = slugify(data.slug || data.title || existing.title);
    if (!nextSlug) {
      return NextResponse.json({ error: "Invalid URL slug." }, { status: 400 });
    }
    if (nextSlug !== existing.slug) {
      const collision = await prisma.blogPost.findUnique({
        where: { slug: nextSlug },
      });
      if (collision) {
        return NextResponse.json(
          { error: "Another article already uses this slug." },
          { status: 409 }
        );
      }
    }
  }

  if (data.categoryId) {
    const cat = await prisma.blogCategory.findUnique({
      where: { id: data.categoryId },
    });
    if (!cat) {
      return NextResponse.json(
        { error: "Selected category does not exist." },
        { status: 400 }
      );
    }
  }

  const cleanContent =
    data.content !== undefined ? sanitizeBlogHtml(data.content) : undefined;
  const readingTimeMinutes =
    cleanContent !== undefined ? estimateReadingTime(cleanContent) : undefined;

  let nextPublishedAt: Date | null | undefined = undefined;
  if (data.publishedAt !== undefined) {
    if (!data.publishedAt) {
      nextPublishedAt = null;
    } else {
      const d = new Date(data.publishedAt);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json(
          { error: "Invalid publication date." },
          { status: 400 }
        );
      }
      nextPublishedAt = d;
    }
  } else if (data.status === "PUBLISHED" && !existing.publishedAt) {
    nextPublishedAt = new Date();
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (data.isFeatured === true) {
      await tx.blogPost.updateMany({
        where: { isFeatured: true, id: { not: id } },
        data: { isFeatured: false },
      });
    }
    return tx.blogPost.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.slug !== undefined ? { slug: nextSlug } : {}),
        ...(data.excerpt !== undefined ? { excerpt: data.excerpt } : {}),
        ...(cleanContent !== undefined ? { content: cleanContent } : {}),
        ...(readingTimeMinutes !== undefined ? { readingTimeMinutes } : {}),
        ...(data.featuredImage !== undefined
          ? { featuredImage: data.featuredImage || null }
          : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.authorName !== undefined ? { authorName: data.authorName } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.isFeatured !== undefined ? { isFeatured: data.isFeatured } : {}),
        ...(data.seoTitle !== undefined ? { seoTitle: data.seoTitle || null } : {}),
        ...(data.seoDescription !== undefined
          ? { seoDescription: data.seoDescription || null }
          : {}),
        ...(nextPublishedAt !== undefined ? { publishedAt: nextPublishedAt } : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });
  });

  return NextResponse.json({ post: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  await prisma.blogPost.delete({ where: { id } });
  return NextResponse.json({ deleted: true, id });
}
