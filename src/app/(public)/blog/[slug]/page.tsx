import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Eye, User } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { formatBlogDate, sanitizeBlogHtml } from "@/lib/blog";
import { ShareButtons } from "@/components/blog/share-buttons";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await prisma.blogPost.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: { category: { select: { name: true } } },
  });

  if (!post) {
    return {
      title: "Article Not Found | Smart Finance Blog",
    };
  }

  const title = post.seoTitle || `${post.title} | Smart Finance Blog`;
  const description = post.seoDescription || post.excerpt;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      publishedTime: (post.publishedAt || post.createdAt).toISOString(),
      authors: [post.authorName],
      section: post.category.name,
      images: post.featuredImage ? [{ url: post.featuredImage }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: post.featuredImage ? [post.featuredImage] : undefined,
    },
  };
}

export default async function BlogArticlePage({
  params,
  searchParams,
}: PageProps) {
  const { slug } = await params;
  const { preview } = await searchParams;

  const isPreviewRequest = preview === "1";
  const currentUser = isPreviewRequest ? await getCurrentUser() : null;
  const canPreviewDraft = Boolean(
    isPreviewRequest && currentUser?.role === "ADMIN"
  );

  const post = await prisma.blogPost.findFirst({
    where: canPreviewDraft ? { slug } : { slug, status: "PUBLISHED" },
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });

  if (!post) {
    notFound();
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

  const safeHtml = sanitizeBlogHtml(post.content);

  return (
    <main className="py-10 sm:py-14">
      <article className="mx-auto max-w-4xl px-5">
        {/* Draft Preview Banner */}
        {post.status === "DRAFT" && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Eye className="h-4 w-4" />
              Admin Draft Preview — This article is not yet visible to public
              visitors.
            </span>
            <Link
              href={`/admin/blog/${post.id}/edit`}
              className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
            >
              Back to Editor
            </Link>
          </div>
        )}

        {/* Back to Blog */}
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Blog
        </Link>

        {/* Article Header */}
        <header className="mt-6">
          <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {post.category.name}
          </span>

          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-[2.65rem]">
            {post.title}
          </h1>

          <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
            {post.excerpt}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-slate-200 py-4 text-xs text-slate-500 sm:text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
              <User className="h-4 w-4 text-slate-400" />
              {post.authorName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-slate-400" />
              {formatBlogDate(post.publishedAt || post.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-slate-400" />
              {post.readingTimeMinutes} min read
            </span>
          </div>
        </header>

        {/* Featured Image */}
        {post.featuredImage && (
          <div className="mt-8 overflow-hidden rounded-3xl border border-slate-200/90 bg-slate-100 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.featuredImage}
              alt={post.title}
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
        )}

        {/* Full Article Content */}
        <div
          className="blog-prose mt-10 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-10"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />

        {/* Share & Navigation Footer */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-4">
          <ShareButtons title={post.title} slug={post.slug} />
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" /> All articles
          </Link>
        </div>
      </article>

      {/* Related Articles */}
      {related.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl border-t border-slate-200 px-5 pt-12">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950">
            Related Articles
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <Link
                key={item.id}
                href={`/blog/${item.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md"
              >
                {item.featuredImage && (
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.featuredImage}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <span className="inline-flex w-fit rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {item.category.name}
                  </span>
                  <h3 className="mt-2.5 line-clamp-2 text-base font-bold text-slate-950 group-hover:text-indigo-700">
                    {item.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-5 text-slate-600">
                    {item.excerpt}
                  </p>
                  <p className="mt-4 text-xs text-slate-400">
                    {formatBlogDate(item.publishedAt || item.createdAt)} ·{" "}
                    {item.readingTimeMinutes} min read
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
