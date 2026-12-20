"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { formatBlogDate, slugify } from "@/lib/blog";

export interface AdminBlogCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  _count: { posts: number };
}

export interface AdminBlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  featuredImage: string | null;
  authorName: string;
  status: "DRAFT" | "PUBLISHED";
  isFeatured: boolean;
  readingTimeMinutes: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
}

interface BlogManagerClientProps {
  initialPosts: AdminBlogPost[];
  initialCategories: AdminBlogCategory[];
}

export function BlogManagerClient({
  initialPosts,
  initialCategories,
}: BlogManagerClientProps) {
  const [tab, setTab] = useState<"articles" | "categories">("articles");
  const [posts, setPosts] = useState<AdminBlogPost[]>(initialPosts);
  const [categories, setCategories] =
    useState<AdminBlogCategory[]>(initialCategories);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL");
  const [categoryFilter, setCategoryFilter] = useState("");

  // Feedback
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Category form state
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catSaving, setCatSaving] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  const stats = {
    total: posts.length,
    published: posts.filter((p) => p.status === "PUBLISHED").length,
    drafts: posts.filter((p) => p.status === "DRAFT").length,
    categories: categories.length,
  };

  const filteredPosts = posts.filter((p) => {
    if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
    if (categoryFilter && p.category.id !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function showNotice(type: "success" | "error", text: string) {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4500);
  }

  async function togglePublish(post: AdminBlogPost) {
    setBusyId(post.id);
    const nextStatus = post.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    try {
      const res = await fetch(`/api/admin/blog/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to update status.");
        return;
      }
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? data.post : p))
      );
      showNotice(
        "success",
        nextStatus === "PUBLISHED"
          ? `"${post.title}" is now published.`
          : `"${post.title}" moved to drafts.`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function toggleFeatured(post: AdminBlogPost) {
    setBusyId(post.id);
    const nextFeatured = !post.isFeatured;
    try {
      const res = await fetch(`/api/admin/blog/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFeatured: nextFeatured }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to update featured status.");
        return;
      }
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id === post.id) return data.post;
          return nextFeatured ? { ...p, isFeatured: false } : p;
        })
      );
      showNotice(
        "success",
        nextFeatured
          ? `"${post.title}" set as Featured Article.`
          : `Removed featured status from "${post.title}".`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function deletePost(post: AdminBlogPost) {
    if (!window.confirm(`Delete "${post.title}"? This action cannot be undone.`)) {
      return;
    }
    setBusyId(post.id);
    try {
      const res = await fetch(`/api/admin/blog/posts/${post.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to delete article.");
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      setCategories((prev) =>
        prev.map((c) =>
          c.id === post.category.id
            ? { ...c, _count: { posts: Math.max(0, c._count.posts - 1) } }
            : c
        )
      );
      showNotice("success", `Deleted "${post.title}".`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setCatSaving(true);
    try {
      const url = editingCatId
        ? `/api/admin/blog/categories/${editingCatId}`
        : "/api/admin/blog/categories";
      const method = editingCatId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          slug: catSlug.trim() || slugify(catName),
          description: catDesc.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to save category.");
        return;
      }

      if (editingCatId) {
        setCategories((prev) =>
          prev.map((c) => (c.id === editingCatId ? data.category : c))
        );
        showNotice("success", `Updated category "${data.category.name}".`);
      } else {
        setCategories((prev) =>
          [...prev, data.category].sort((a, b) => a.name.localeCompare(b.name))
        );
        showNotice("success", `Created category "${data.category.name}".`);
      }

      setEditingCatId(null);
      setCatName("");
      setCatSlug("");
      setCatDesc("");
    } finally {
      setCatSaving(false);
    }
  }

  function startEditCategory(cat: AdminBlogCategory) {
    setEditingCatId(cat.id);
    setCatName(cat.name);
    setCatSlug(cat.slug);
    setCatDesc(cat.description || "");
  }

  async function deleteCategory(cat: AdminBlogCategory) {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    setBusyId(cat.id);
    try {
      const res = await fetch(`/api/admin/blog/categories/${cat.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to delete category.");
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      showNotice("success", `Deleted category "${cat.name}".`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Admin · Content Management
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950">
            Blog Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, publish, and organize articles for the Smart Finance Blog.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/blog"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" />
            View Public Blog
          </Link>
          <Link
            href="/admin/blog/new"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New Article
          </Link>
        </div>
      </div>

      {/* Toast Notification */}
      {notice && (
        <div
          className={`mt-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-4 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Blog Overview Cards */}
      <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total Articles",
            value: stats.total,
            icon: FileText,
            accent: "bg-indigo-50 text-indigo-600",
          },
          {
            label: "Published Articles",
            value: stats.published,
            icon: Globe,
            accent: "bg-emerald-50 text-emerald-600",
          },
          {
            label: "Draft Articles",
            value: stats.drafts,
            icon: Edit3,
            accent: "bg-amber-50 text-amber-600",
          },
          {
            label: "Total Categories",
            value: stats.categories,
            icon: FolderOpen,
            accent: "bg-violet-50 text-violet-600",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-950">
                {card.value}
              </p>
            </article>
          );
        })}
      </section>

      {/* Tabs */}
      <div className="mt-8 flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("articles")}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            tab === "articles"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Articles ({stats.total})
        </button>
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            tab === "categories"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Categories ({stats.categories})
        </button>
      </div>

      {/* ARTICLES TAB */}
      {tab === "articles" && (
        <section className="mt-6">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by title, slug, or author..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "ALL" | "PUBLISHED" | "DRAFT"
                )
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Articles List */}
          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            {filteredPosts.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No articles match your filters.
                </p>
                <Link
                  href="/admin/blog/new"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" /> Create article
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredPosts.map((post) => {
                  const isBusy = busyId === post.id;
                  return (
                    <div
                      key={post.id}
                      className="flex flex-col gap-4 p-5 transition-colors hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-4">
                        <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                          {post.featuredImage ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={post.featuredImage}
                              alt={post.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-slate-400">
                              No image
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                post.status === "PUBLISHED"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {post.status === "PUBLISHED"
                                ? "Published"
                                : "Draft"}
                            </span>
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                              {post.category.name}
                            </span>
                            {post.isFeatured && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                                <Star className="h-3 w-3 fill-violet-600" />
                                Featured
                              </span>
                            )}
                          </div>

                          <h3 className="mt-1.5 truncate text-base font-bold text-slate-950">
                            {post.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            /{post.slug} · By {post.authorName} ·{" "}
                            {formatBlogDate(post.publishedAt || post.createdAt)}{" "}
                            · {post.readingTimeMinutes} min read
                          </p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/blog/${post.slug}${
                            post.status === "DRAFT" ? "?preview=1" : ""
                          }`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Preview
                        </Link>

                        <Link
                          href={`/admin/blog/${post.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Link>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => togglePublish(post)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                            post.status === "PUBLISHED"
                              ? "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          {post.status === "PUBLISHED"
                            ? "Unpublish"
                            : "Publish"}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          title={
                            post.isFeatured
                              ? "Remove featured"
                              : "Set as featured article"
                          }
                          onClick={() => toggleFeatured(post)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                            post.isFeatured
                              ? "border-violet-300 bg-violet-50 text-violet-700"
                              : "border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:text-violet-700"
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              post.isFeatured ? "fill-violet-600" : ""
                            }`}
                          />
                          Featured
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => deletePost(post)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* CATEGORIES TAB */}
      {tab === "categories" && (
        <section className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Category Form */}
          <form
            onSubmit={handleSaveCategory}
            className="h-fit rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5"
          >
            <h2 className="text-lg font-bold text-slate-950">
              {editingCatId ? "Edit Category" : "Add New Category"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Organize blog articles by topic for easier discovery.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => {
                    setCatName(e.target.value);
                    if (!editingCatId) setCatSlug(slugify(e.target.value));
                  }}
                  placeholder="e.g. Retirement Planning"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  URL Slug
                </label>
                <input
                  type="text"
                  value={catSlug}
                  onChange={(e) => setCatSlug(slugify(e.target.value))}
                  placeholder="retirement-planning"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Description (optional)
                </label>
                <textarea
                  rows={3}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description for this category"
                  className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={catSaving}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {catSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingCatId ? "Update Category" : "Create Category"}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName("");
                      setCatSlug("");
                      setCatDesc("");
                    }}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </form>

          {/* Category List */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:col-span-7">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-sm font-bold text-slate-900">
                Existing Categories
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900">{cat.name}</p>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        {cat._count.posts}{" "}
                        {cat._count.posts === 1 ? "article" : "articles"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      /{cat.slug}
                      {cat.description ? ` · ${cat.description}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditCategory(cat)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cat.id}
                      onClick={() => deleteCategory(cat)}
                      className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
