import { z } from "zod";

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function estimateReadingTime(content: string): number {
  const words = stripHtml(content).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function sanitizeBlogHtml(input: string): string {
  if (!input) return "";
  let clean = input;
  // Remove dangerous elements with their contents
  clean = clean.replace(
    /<\s*(script|iframe|object|embed|style|form|textarea|select|button|meta|link|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ""
  );
  // Remove standalone dangerous self-closing tags
  clean = clean.replace(
    /<\s*(script|iframe|object|embed|style|input|meta|link|base)\b[^>]*\/?>/gi,
    ""
  );
  // Remove inline event handlers (onclick, onerror, onload, etc.)
  clean = clean.replace(
    /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    ""
  );
  // Neutralize javascript:, vbscript:, and non-image data: URIs in href/src
  clean = clean.replace(
    /(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data:(?!image\/(?:png|jpeg|jpg|webp|gif)))[^"']*\2/gi,
    '$1="#"'
  );
  return clean.trim();
}

export function formatBlogDate(date: Date | string | null | undefined): string {
  if (!date) return "Unpublished";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "Unpublished";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const imagePathSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/") ||
      /^https?:\/\/.+/i.test(val),
    "Featured image must be a relative path (/images/...) or http(s) URL."
  );

export const blogCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(120),
  slug: z.string().trim().max(140).optional(),
  description: z.string().trim().max(255).optional().nullable(),
});

export const blogPostSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(200),
  slug: z.string().trim().max(220).optional(),
  excerpt: z.string().trim().min(10, "Short description must be at least 10 characters.").max(500),
  content: z.string().trim().min(20, "Article content must be at least 20 characters."),
  featuredImage: imagePathSchema.optional().nullable(),
  categoryId: z.string().trim().min(1, "Category is required."),
  authorName: z.string().trim().min(2, "Author name is required.").max(120),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  isFeatured: z.boolean().default(false),
  seoTitle: z.string().trim().max(200).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  publishedAt: z.string().trim().optional().nullable(),
});

export const blogPostPatchSchema = blogPostSchema.partial();
