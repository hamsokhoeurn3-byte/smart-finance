import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BlogEditorClient } from "@/components/admin/blog-editor-client";

export default async function AdminEditBlogPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const { id } = await params;

  const [post, categories] = await Promise.all([
    prisma.blogPost.findUnique({ where: { id } }),
    prisma.blogCategory.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!post) {
    notFound();
  }

  const toLocalDateTime = (d: Date | null) => {
    if (!d) return "";
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };

  return (
    <BlogEditorClient
      mode="edit"
      categories={categories}
      initialPost={{
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content: post.content,
        featuredImage: post.featuredImage || "",
        categoryId: post.categoryId,
        authorName: post.authorName,
        status: post.status,
        isFeatured: post.isFeatured,
        seoTitle: post.seoTitle || "",
        seoDescription: post.seoDescription || "",
        publishedAt: toLocalDateTime(post.publishedAt),
      }}
    />
  );
}
