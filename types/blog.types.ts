/**
 * The public blog API (`/api/v1/blog`) as the backend answers it. Image URLs
 * are site-relative (`/blog/images/<slug>/<file>`); `next.config.ts` rewrites
 * them to the backend.
 */

/** A post in the list: everything but its body. */
export interface BlogPostSummary {
  slug: string;
  title: string;
  /** The meta description. */
  description: string;
  /** The card's teaser text. */
  excerpt: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  /** ISO 8601. */
  publishedAt: string;
  /** ISO 8601. */
  updatedAt: string;
  /** The languages the post's slug exists in, "en" first; missing from a backend without translations. */
  languages?: string[];
}

/** An image of a post, as stored: its URL is the one the markdown references. */
export interface BlogImage {
  url: string;
  alt: string;
  width: number;
  height: number;
}

/** A post named from another one's page. */
export interface BlogPostLink {
  slug: string;
  title: string;
}

/** `GET /api/v1/blog/posts/:slug`. */
export interface BlogPost extends BlogPostSummary {
  bodyMarkdown: string;
  images: BlogImage[];
  /** The closest older post by `publishedAt`; null for the oldest (missing from a backend without it). */
  previous?: BlogPostLink | null;
  /** The closest newer post by `publishedAt`; null for the newest (missing from a backend without it). */
  next?: BlogPostLink | null;
}

/** `GET /api/v1/blog/posts?page&pageSize`: newest `publishedAt` first. */
export interface BlogPostList {
  items: BlogPostSummary[];
  page: number;
  pageSize: number;
  total: number;
  /** The site languages with at least one post; missing from a backend without translations. */
  languagesWithPosts?: string[];
}

/** A post as the sitemap lists it. */
export interface BlogSitemapEntry {
  slug: string;
  updatedAt: string;
  /** The languages the post exists in; missing from a backend without translations (English only). */
  languages?: string[];
}
