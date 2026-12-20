import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import {
  BlogListClient,
  type PublicBlogCategory,
  type PublicBlogPost,
} from "@/components/blog/blog-list-client";

export const metadata: Metadata = {
  title: "Smart Finance Blog | Practical Personal Finance Insights",
  description:
    "Practical insights to help you make smarter financial decisions.",
  openGraph: {
    title: "Smart Finance Blog",
    description:
      "Practical insights to help you make smarter financial decisions.",
    type: "website",
  },
};

const PAGE_SIZE = 6;

export default async function BlogPage() {
  const [total, rawPosts, rawCategories, rawFeatured] = await Promise.all([
    prisma.blogPost.count({ where: { status: "PUBLISHED" } }),
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: PAGE_SIZE,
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
    prisma.blogPost.findFirst({
      where: { status: "PUBLISHED", isFeatured: true },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const serializePost = (
    p: (typeof rawPosts)[number]
  ): PublicBlogPost => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    featuredImage: p.featuredImage,
    authorName: p.authorName,
    readingTimeMinutes: p.readingTimeMinutes,
    isFeatured: p.isFeatured,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    category: p.category,
  });

  const initialPosts = rawPosts.map(serializePost);
  const initialFeatured = rawFeatured ? serializePost(rawFeatured) : null;
  const initialCategories: PublicBlogCategory[] = rawCategories;

  return (
    <main>
      {/* Hero Banner */}
      <section className="bg-hero-mesh bg-subtle-grid border-b border-slate-200/80 py-14 sm:py-18">
        <div className="mx-auto max-w-6xl px-5">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Smart Finance Journal
          </p>
          <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            Smart Finance Blog
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Practical insights to help you make smarter financial decisions.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:py-14">
        <BlogListClient
          initialFeatured={initialFeatured}
          initialPosts={initialPosts}
          initialCategories={initialCategories}
          initialTotal={total}
          pageSize={PAGE_SIZE}
        />
      </section>
    </main>
  );
}
