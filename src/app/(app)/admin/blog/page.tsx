import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  BlogManagerClient,
  type AdminBlogCategory,
  type AdminBlogPost,
} from "@/components/admin/blog-manager-client";

export default async function AdminBlogPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const [rawPosts, rawCategories] = await Promise.all([
    prisma.blogPost.findMany({
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
    prisma.blogCategory.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { posts: true } },
      },
    }),
  ]);

  const initialPosts: AdminBlogPost[] = rawPosts.map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    featuredImage: p.featuredImage,
    authorName: p.authorName,
    status: p.status,
    isFeatured: p.isFeatured,
    readingTimeMinutes: p.readingTimeMinutes,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    category: p.category,
  }));

  const initialCategories: AdminBlogCategory[] = rawCategories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    _count: c._count,
  }));

  return (
    <BlogManagerClient
      initialPosts={initialPosts}
      initialCategories={initialCategories}
    />
  );
}
