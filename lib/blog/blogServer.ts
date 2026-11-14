import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { logError } from "@/lib/logger";
import { routing } from "@/i18n/routing";
import { apiLocale } from "@/lib/i18n/apiLocale";
import type { BlogPost, BlogPostList, BlogSitemapEntry } from "@/types/blog.types";

/**
 * Server-side fetchers for the public blog (`app/[locale]/blog`, the JSON-LD slot and
 * the sitemap). The answers are the same for every visitor, so no visitor
 * headers are sent and the Next server keeps each one for
 * `BLOG_REVALIDATE_S`: a new post shows up within that time. Next keeps only
 * 200 answers, so a failure or a 404 is asked again on the next request.
 * When `JOBS_SSR_SHARED_KEY` is set, `x-curri-ssr-key` tells the backend the
 * request comes from the Next server (a server-only variable, never
 * `NEXT_PUBLIC_*`).
 */

const BLOG_API_PATH = "/api/v1/blog";
/** How long the Next server keeps a blog answer. */
export const BLOG_REVALIDATE_S = 300;
/** How long a blog request may take before it fails. */
export const BLOG_TIMEOUT_MS = 8000;
/** Posts per page of `/blog`. */
export const BLOG_PAGE_SIZE = 12;
/** The list endpoint's largest page size. */
const MAX_PAGE_SIZE = 50;
/** The list endpoint's largest page (the backend's `BLOG_MAX_PAGE`); a higher one is a 400. */
export const BLOG_MAX_PAGE = 10_000;
/** The sitemap is rebuilt hourly; its reads are kept as long. */
const SITEMAP_REVALIDATE_S = 3600;
/** At most this many list pages for the sitemap (2,500 posts), whatever `total` says. */
const MAX_SITEMAP_PAGES = 50;
/** The backend's slug rule; any other slug is not a post, and no request is made. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 80;

/** Non-OK answer from the blog API (other than a post's 404). */
export class BlogRequestError extends Error {
  readonly status: number;

  constructor(status: number, path: string) {
    super(`Blog request failed with ${status}: ${path}`);
    this.name = "BlogRequestError";
    this.status = status;
  }
}

function apiUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    throw new Error("NEXT_PUBLIC_API_URL is not set");
  }
  return `${base.replace(/\/+$/, "")}${BLOG_API_PATH}${path}`;
}

function requestHeaders(): Record<string, string> {
  const result: Record<string, string> = { Accept: "application/json" };
  const ssrKey = process.env.JOBS_SSR_SHARED_KEY;
  if (ssrKey) result["x-curri-ssr-key"] = ssrKey;
  return result;
}

function send(path: string, revalidate: number): Promise<Response> {
  return fetch(apiUrl(path), {
    headers: requestHeaders(),
    next: { revalidate },
    signal: AbortSignal.timeout(BLOG_TIMEOUT_MS),
  });
}

/**
 * `language` is the version asked for (none: English). A backend without translations rejects the
 * parameter as unknown (a 400): the request is sent again without it, and its answer names no languages.
 */
async function getBlog(path: string, revalidate: number, language?: string): Promise<Response> {
  const wanted = language && apiLocale(language);
  if (!wanted) return send(path, revalidate);
  const response = await send(`${path}${path.includes("?") ? "&" : "?"}language=${wanted}`, revalidate);
  return response.status === 400 ? send(path, revalidate) : response;
}

const clampInt = (value: number, min: number, max: number): number =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : min;

async function getPostsPage(page: number, pageSize: number, revalidate: number, language?: string): Promise<BlogPostList> {
  const query = new URLSearchParams({
    page: String(clampInt(page, 1, Number.MAX_SAFE_INTEGER)),
    pageSize: String(clampInt(pageSize, 1, MAX_PAGE_SIZE)),
  });
  const path = `/posts?${query}`;
  const response = await getBlog(path, revalidate, language);
  if (!response.ok) throw new BlogRequestError(response.status, path);
  return (await response.json()) as BlogPostList;
}

/**
 * GET /api/v1/blog/posts: one page of posts, newest first, in `language` (default English). Throws
 * `BlogRequestError` on a non-OK answer, and rejects on a network failure,
 * a timeout (`BLOG_TIMEOUT_MS`) or a missing API URL.
 *
 * Wrapped in React `cache` so `generateMetadata` and the page share one call
 * per request.
 */
export const fetchBlogPosts = cache(
  (page: number = 1, pageSize: number = BLOG_PAGE_SIZE, language?: string): Promise<BlogPostList> =>
    getPostsPage(page, pageSize, BLOG_REVALIDATE_S, language)
);

/** A list of posts and the language it is in. */
export interface LocalizedBlogPosts extends BlogPostList {
  language: string;
}

/**
 * The page's posts in `locale`; the English posts, named as such in `language`, when the locale has none
 * (or the backend has no translations). Shared per request like `fetchBlogPosts`.
 */
export const fetchLocalizedBlogPosts = cache(
  async (page: number, pageSize: number, locale: string): Promise<LocalizedBlogPosts> => {
    if (apiLocale(locale)) {
      const list = await fetchBlogPosts(page, pageSize, locale);
      if (list.languagesWithPosts?.includes(locale)) return { ...list, language: locale };
    }
    return { ...(await fetchBlogPosts(page, pageSize)), language: routing.defaultLocale };
  }
);

/**
 * GET /api/v1/blog/posts/:slug, in `language` (default English). Null when the post does not exist: a 404, or
 * a slug the backend would never give a post (no request is made). Throws
 * `BlogRequestError` on any other non-OK answer, and rejects like
 * `fetchBlogPosts`.
 *
 * Wrapped in React `cache` so `generateMetadata`, the page and the JSON-LD
 * slot share one call per request.
 */
export const fetchBlogPost = cache(async (slug: string, language?: string): Promise<BlogPost | null> => {
  if (slug.length > MAX_SLUG_LENGTH || !SLUG_PATTERN.test(slug)) return null;
  const path = `/posts/${slug}`;
  const response = await getBlog(path, BLOG_REVALIDATE_S, language);
  if (response.status === 404) return null;
  if (!response.ok) throw new BlogRequestError(response.status, path);
  return (await response.json()) as BlogPost;
});

/**
 * The post in `locale` and the language it is in: the English post when it has no version in the locale
 * (or the backend has no translations, and names no languages). Null when there is no such post at all.
 * Shared per request, so the page, its metadata and the JSON-LD slot read it once.
 */
export const fetchLocalizedBlogPost = cache(
  async (slug: string, locale: string): Promise<{ post: BlogPost; language: string } | null> => {
    if (apiLocale(locale)) {
      const post = await fetchBlogPost(slug, locale);
      if (post?.languages) return { post, language: locale };
    }
    const post = await fetchBlogPost(slug);
    return post && { post, language: routing.defaultLocale };
  }
);

/**
 * Every published post's slug, last update and languages, read through the list
 * endpoint in pages of 50. Never throws (Next.js control flow aside): [] when
 * any request fails (logged), so the sitemap keeps its static pages.
 */
export async function fetchBlogSitemapEntries(): Promise<BlogSitemapEntry[]> {
  try {
    const entries: BlogSitemapEntry[] = [];
    for (let page = 1; page <= MAX_SITEMAP_PAGES; page += 1) {
      const { items, total } = await getPostsPage(page, MAX_PAGE_SIZE, SITEMAP_REVALIDATE_S);
      entries.push(...items.map(({ slug, updatedAt, languages }) => ({ slug, updatedAt, languages })));
      if (items.length < MAX_PAGE_SIZE || entries.length >= total) break;
    }
    return entries;
  } catch (error) {
    unstable_rethrow(error);
    logError("Blog sitemap entries failed; the sitemap lists no posts", error);
    return [];
  }
}
