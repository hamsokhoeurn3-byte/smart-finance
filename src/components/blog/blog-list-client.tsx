"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Calendar,
  Clock,
  Loader2,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { formatBlogDate } from "@/lib/blog";

export interface PublicBlogCategory {
  id: string;
  name: string;
  slug: string;
  _count: { posts: number };
}

export interface PublicBlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  featuredImage: string | null;
  authorName: string;
  readingTimeMinutes: number;
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
}

interface BlogListClientProps {
  initialFeatured: PublicBlogPost | null;
  initialPosts: PublicBlogPost[];
  initialCategories: PublicBlogCategory[];
  initialTotal: number;
  pageSize: number;
}

export function BlogListClient({
  initialFeatured,
  initialPosts,
  initialCategories,
  initialTotal,
  pageSize,
}: BlogListClientProps) {
  const [featured, setFeatured] = useState<PublicBlogPost | null>(initialFeatured);
  const [posts, setPosts] = useState<PublicBlogPost[]>(initialPosts);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const hasMore = posts.length < total;
  const isFiltering = Boolean(query.trim() || activeCategory);

  async function fetchPosts(opts: {
    nextQuery: string;
    nextCategory: string;
    nextPage: number;
    append: boolean;
  }) {
    if (opts.append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams();
      if (opts.nextQuery.trim()) params.set("q", opts.nextQuery.trim());
      if (opts.nextCategory) params.set("category", opts.nextCategory);
      params.set("page", String(opts.nextPage));
      params.set("limit", String(pageSize));

      const res = await fetch(`/api/blog?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();

      if (opts.append) {
        setPosts((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const incoming = (data.posts as PublicBlogPost[]).filter(
            (p) => !existingIds.has(p.id)
          );
          return [...prev, ...incoming];
        });
      } else {
        setPosts(data.posts || []);
        setFeatured(data.featured || null);
      }
      setTotal(data.pagination?.total ?? 0);
      setPage(opts.nextPage);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    fetchPosts({
      nextQuery: query,
      nextCategory: activeCategory,
      nextPage: 1,
      append: false,
    });
  }

  function handleCategoryChange(slug: string) {
    setActiveCategory(slug);
    fetchPosts({
      nextQuery: query,
      nextCategory: slug,
      nextPage: 1,
      append: false,
    });
  }

  function handleResetFilters() {
    setQuery("");
    setActiveCategory("");
    fetchPosts({
      nextQuery: "",
      nextCategory: "",
      nextPage: 1,
      append: false,
    });
  }

  const displayedPosts =
    !isFiltering && featured
      ? posts.filter((p) => p.id !== featured.id)
      : posts;

  return (
    <div>
      {/* Search & Category Filter Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search articles by title, topic, or author..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-10 text-sm text-slate-900 outline-none transition-all focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  fetchPosts({
                    nextQuery: "",
                    nextCategory: activeCategory,
                    nextPage: 1,
                    append: false,
                  });
                }}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Search
          </button>
        </form>

        {/* Category Filter Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCategoryChange("")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              activeCategory === ""
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
            }`}
          >
            All Categories
          </button>
          {initialCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategoryChange(cat.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                activeCategory === cat.slug
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
              }`}
            >
              {cat.name}
              <span
                className={`ml-1.5 ${
                  activeCategory === cat.slug
                    ? "text-indigo-200"
                    : "text-slate-400"
                }`}
              >
                ({cat._count.posts})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Featured Article Section */}
      {!isFiltering && featured && (
        <section className="mt-10">
          <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-600">
            <Sparkles className="h-4 w-4" />
            <span>Featured Article</span>
          </div>

          <Link
            href={`/blog/${featured.slug}`}
            className="group grid overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-950/5 lg:grid-cols-12"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 lg:col-span-6 lg:aspect-auto">
              {featured.featuredImage ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={featured.featuredImage}
                  alt={featured.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full min-h-60 items-center justify-center bg-gradient-to-br from-indigo-600 to-violet-600 text-white/80">
                  Smart Finance Editorial
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-6">
              <div>
                <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  {featured.category.name}
                </span>
                <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-950 transition-colors group-hover:text-indigo-700 sm:text-3xl">
                  {featured.title}
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
                  {featured.excerpt}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    {featured.authorName}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {formatBlogDate(featured.publishedAt || featured.createdAt)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {featured.readingTimeMinutes} min read
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 transition-transform group-hover:translate-x-1">
                  Read article <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </div>
          </Link>
        </section>
      )}

      {/* Latest Articles Section */}
      <section className="mt-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-950">
              {isFiltering ? "Matching Articles" : "Latest Articles"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {total} {total === 1 ? "article" : "articles"} available
            </p>
          </div>
          {isFiltering && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : displayedPosts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              No articles found
            </p>
            <p className="mt-1.5 text-sm text-slate-500">
              Try adjusting your search keywords or selecting a different
              category.
            </p>
            {isFiltering && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Show all articles
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {displayedPosts.map((post) => (
              <article
                key={post.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-950/5"
              >
                <Link
                  href={`/blog/${post.slug}`}
                  className="relative aspect-[16/10] overflow-hidden bg-slate-100"
                >
                  {post.featuredImage ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={post.featuredImage}
                      alt={post.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-800 to-indigo-900 text-xs font-medium text-white/75">
                      Smart Finance
                    </div>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {post.category.name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      {post.readingTimeMinutes} min
                    </span>
                  </div>

                  <Link href={`/blog/${post.slug}`} className="mt-3 block">
                    <h3 className="line-clamp-2 text-lg font-bold tracking-tight text-slate-950 transition-colors group-hover:text-indigo-700">
                      {post.title}
                    </h3>
                  </Link>

                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">
                    {post.excerpt}
                  </p>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                    <span className="truncate font-medium text-slate-700">
                      {post.authorName}
                    </span>
                    <span className="shrink-0">
                      {formatBlogDate(post.publishedAt || post.createdAt)}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Load More Pagination */}
        {hasMore && !loading && (
          <div className="mt-10 text-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() =>
                fetchPosts({
                  nextQuery: query,
                  nextCategory: activeCategory,
                  nextPage: page + 1,
                  append: true,
                })
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
              Load more articles
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
