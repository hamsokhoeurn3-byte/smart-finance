import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BlogEditorClient } from "@/components/admin/blog-editor-client";

export default async function AdminNewBlogPostPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const categories = await prisma.blogCategory.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <BlogEditorClient
      mode="create"
      categories={categories}
      initialPost={{
        title: "",
        slug: "",
        excerpt: "",
        content:
          "<h2>Introduction</h2>\n<p>Start writing practical, clear financial insights here...</p>\n",
        featuredImage: "/images/blog/budgeting-guide.jpg",
        categoryId: categories[0]?.id || "",
        authorName: user.name,
        status: "DRAFT",
        isFeatured: false,
        seoTitle: "",
        seoDescription: "",
        publishedAt: "",
      }}
    />
  );
}
