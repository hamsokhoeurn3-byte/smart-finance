"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowLeft,
  Bold,
  Eye,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Loader2,
  Quote,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { sanitizeBlogHtml, slugify } from "@/lib/blog";

interface CategoryOption {
  id: string;
  name: string;
}

export interface EditablePost {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  categoryId: string;
  authorName: string;
  status: "DRAFT" | "PUBLISHED";
  isFeatured: boolean;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string;
}

const PRESET_IMAGES = [
  { label: "Budgeting Guide", url: "/images/blog/budgeting-guide.jpg" },
  { label: "Saving Goals", url: "/images/blog/saving-goals.jpg" },
  { label: "Financial Education", url: "/images/blog/financial-education.jpg" },
  { label: "Dashboard Guide", url: "/images/blog/smart-finance-dashboard.jpg" },
];

const TOOLBAR_ACTIONS = [
  { icon: Heading2, label: "H2", before: "<h2>", after: "</h2>\n", fallback: "Section Heading" },
  { icon: Heading3, label: "H3", before: "<h3>", after: "</h3>\n", fallback: "Subheading" },
  { icon: Bold, label: "Bold", before: "<strong>", after: "</strong>", fallback: "bold text" },
  { icon: Italic, label: "Italic", before: "<em>", after: "</em>", fallback: "italic text" },
  { icon: List, label: "Bullet List", before: "<ul>\n  <li>", after: "</li>\n</ul>\n", fallback: "Key takeaway" },
  { icon: ListOrdered, label: "Numbered List", before: "<ol>\n  <li>", after: "</li>\n</ol>\n", fallback: "First step" },
  { icon: Quote, label: "Quote", before: "<blockquote>", after: "</blockquote>\n", fallback: "Financial tip or key insight" },
  { icon: LinkIcon, label: "Link", before: '<a href="https://example.com">', after: "</a>", fallback: "Link text" },
];

export function BlogEditorClient({
  mode,
  categories,
  initialPost,
}: {
  mode: "create" | "edit";
  categories: CategoryOption[];
  initialPost: EditablePost;
}) {
  const router = useRouter();
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const [form, setForm] = useState<EditablePost>(initialPost);
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [editorView, setEditorView] = useState<"write" | "preview">("write");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateField<K extends keyof EditablePost>(
    key: K,
    value: EditablePost[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleTitleChange(val: string) {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: slugTouched ? prev.slug : slugify(val),
    }));
  }

  // Rich-text HTML formatting helper
  function wrapSelection(before: string, after: string, fallback: string) {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = form.content.slice(start, end) || fallback;
    const next =
      form.content.slice(0, start) +
      before +
      selected +
      after +
      form.content.slice(end);
    updateField("content", next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length + after.length;
      el.setSelectionRange(cursor, cursor);
    });
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/blog/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Image upload failed.");
        return;
      }
      updateField("featuredImage", data.url);
    } catch {
      setError("Network error while uploading image.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(overrideStatus?: "DRAFT" | "PUBLISHED") {
    setError(null);
    setSaving(true);
    const statusToSave = overrideStatus ?? form.status;

    try {
      const payload = {
        title: form.title,
        slug: form.slug || slugify(form.title),
        excerpt: form.excerpt,
        content: form.content,
        featuredImage: form.featuredImage || null,
        categoryId: form.categoryId,
        authorName: form.authorName,
        status: statusToSave,
        isFeatured: form.isFeatured,
        seoTitle: form.seoTitle || null,
        seoDescription: form.seoDescription || null,
        publishedAt: form.publishedAt
          ? new Date(form.publishedAt).toISOString()
          : null,
      };

      const url =
        mode === "edit" && form.id
          ? `/api/admin/blog/posts/${form.id}`
          : "/api/admin/blog/posts";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save article.");
        return;
      }

      router.push("/admin/blog");
      router.refresh();
    } catch {
      setError("Network error while saving article.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!form.id) return;
    if (!window.confirm(`Delete "${form.title}" permanently?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/blog/posts/${form.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to delete article.");
        return;
      }
      router.push("/admin/blog");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/blog"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Blog Management
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            {mode === "edit" ? "Edit Article" : "Create New Article"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode === "edit" && form.slug && (
            <Link
              href={`/blog/${form.slug}?preview=1`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Eye className="h-4 w-4" />
              Live Preview
            </Link>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit("DRAFT")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit("PUBLISHED")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Publish
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      <div className="mt-7 grid gap-6 lg:grid-cols-12">
        {/* Main Content Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Title, Slug, Excerpt */}
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Article Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. The 50/30/20 Budget Rule Explained Simply"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 text-base font-semibold text-slate-950 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                URL Slug *
              </label>
              <div className="mt-1.5 flex items-center rounded-xl border border-slate-200 bg-slate-50/70 focus-within:border-indigo-500 focus-within:bg-white">
                <span className="pl-3.5 text-xs font-medium text-slate-400">
                  /blog/
                </span>
                <input
                  type="text"
                  required
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    updateField("slug", slugify(e.target.value));
                  }}
                  placeholder="the-50-30-20-budget-rule"
                  className="w-full bg-transparent px-2 py-2.5 text-sm text-slate-900 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Short Description / Excerpt *
              </label>
              <textarea
                rows={3}
                required
                maxLength={500}
                value={form.excerpt}
                onChange={(e) => updateField("excerpt", e.target.value)}
                placeholder="A concise summary shown on blog cards and search results..."
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>
          </div>

          {/* Rich-Text Content Editor */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2.5">
              {/* Formatting Toolbar */}
              <div className="flex flex-wrap items-center gap-1">
                {TOOLBAR_ACTIONS.map((btn) => {
                  const Icon = btn.icon;
                  return (
                    <button
                      key={btn.label}
                      type="button"
                      title={btn.label}
                      disabled={editorView === "preview"}
                      onClick={() =>
                        wrapSelection(btn.before, btn.after, btn.fallback)
                      }
                      className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-white hover:text-indigo-600 disabled:opacity-40"
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>

              {/* Write / Preview Tabs */}
              <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setEditorView("write")}
                  className={`rounded-md px-3 py-1 transition-colors ${
                    editorView === "write"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Write
                </button>
                <button
                  type="button"
                  onClick={() => setEditorView("preview")}
                  className={`rounded-md px-3 py-1 transition-colors ${
                    editorView === "preview"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Preview
                </button>
              </div>
            </div>

            {editorView === "write" ? (
              <textarea
                ref={contentRef}
                rows={16}
                required
                value={form.content}
                onChange={(e) => updateField("content", e.target.value)}
                placeholder="<p>Write your article content here using the formatting toolbar or clean HTML...</p>"
                className="w-full resize-y p-5 font-mono text-sm leading-relaxed text-slate-800 outline-none"
              />
            ) : (
              <div
                className="blog-prose min-h-96 p-6"
                dangerouslySetInnerHTML={{
                  __html:
                    sanitizeBlogHtml(form.content) ||
                    "<p>Nothing to preview yet.</p>",
                }}
              />
            )}
          </div>

          {/* SEO Metadata */}
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
              SEO Metadata
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                SEO Title (optional — defaults to article title)
              </label>
              <input
                type="text"
                maxLength={200}
                value={form.seoTitle}
                onChange={(e) => updateField("seoTitle", e.target.value)}
                placeholder="Custom search engine title"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                SEO Description (optional — defaults to excerpt)
              </label>
              <textarea
                rows={2}
                maxLength={320}
                value={form.seoDescription}
                onChange={(e) => updateField("seoDescription", e.target.value)}
                placeholder="Meta description for search engines and social cards"
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Sidebar Settings Column */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Publishing Settings */}
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
              Publishing Settings
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Category *
              </label>
              <select
                required
                value={form.categoryId}
                onChange={(e) => updateField("categoryId", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Author *
              </label>
              <input
                type="text"
                required
                value={form.authorName}
                onChange={(e) => updateField("authorName", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Publication Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  updateField("status", e.target.value as "DRAFT" | "PUBLISHED")
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Publication Date
              </label>
              <input
                type="datetime-local"
                value={form.publishedAt}
                onChange={(e) => updateField("publishedAt", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
              <span className="text-xs font-semibold text-slate-700">
                Featured Article
              </span>
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => updateField("isFeatured", e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
          </div>

          {/* Featured Image Upload */}
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
              Featured Image
            </h2>

            {form.featuredImage && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.featuredImage}
                  alt="Featured preview"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 px-4 py-3 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              {uploading ? "Uploading..." : "Upload JPG, PNG, or WebP (max 5 MB)"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Or Image Path / URL
              </label>
              <input
                type="text"
                value={form.featuredImage}
                onChange={(e) => updateField("featuredImage", e.target.value)}
                placeholder="/images/blog/budgeting-guide.jpg"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Built-in Editorial Covers
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {PRESET_IMAGES.map((img) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => updateField("featuredImage", img.url)}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors ${
                      form.featuredImage === img.url
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {img.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Danger Zone for Edit Mode */}
          {mode === "edit" && form.id && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5">
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" />
                Delete Article
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
