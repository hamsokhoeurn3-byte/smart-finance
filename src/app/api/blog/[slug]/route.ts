import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const post = await prisma.blogPost.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });

  if (!post) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  const related = await prisma.blogPost.findMany({
    where: {
      status: "PUBLISHED",
      categoryId: post.categoryId,
      id: { not: post.id },
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 3,
  });

  return NextResponse.json({ post, related });
}
