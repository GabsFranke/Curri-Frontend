/**
 * The blog's URLs, dates, and what search engines read about it: the list's
 * title and description, the share image, and the JSON-LD of a post. Shared
 * by the pages, the `@structured` slot and the client components (no
 * server-only imports here).
 */
import type { BlogImage, BlogPost } from "@/types/blog.types";
import { SITE_URL } from "@/app/jobs/jobsRoutes";
import { HOME_CRUMB, breadcrumbList, type Crumb } from "@/app/jobs/boardSeo";

export const BLOG_PATH = "/blog";
export const BLOG_TITLE = "Blog";
export const BLOG_DESCRIPTION =
  "Career advice, resume guides and walkthroughs of Curri for job seekers: " +
  "tailor your CV to each job, get past ATS checks and land more interviews.";

/** The landing page's sign-up link. */
export const BLOG_SIGN_UP_HREF = "/auth/login?screen_hint=signup&returnTo=/dashboard";

/** The root layout's share image, for a page without a cover (a page's `openGraph` replaces the layout's). */
export const BLOG_SHARE_IMAGE = {
  url: `${SITE_URL}/og-image.png`,
  width: 1200,
  height: 630,
  alt: "Curri - AI-Powered CV Builder",
};

/** A page of the list: `/blog` for the first, `/blog?page=N` after it. */
export const blogPageHref = (page: number) => (page > 1 ? `${BLOG_PATH}?page=${page}` : BLOG_PATH);

export const blogPostPath = (slug: string) => `${BLOG_PATH}/${slug}`;

/** A site path as an absolute production URL (share cards and JSON-LD need one). */
export const absoluteUrl = (path: string) => new URL(path, SITE_URL).toString();

/** A post's date as the blog shows it: "October 26, 2026", the UTC day, so the server and the browser agree. */
export const formatBlogDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** The post's cover, sized when it is one of the post's images; null without one. */
export function coverImageOf(post: BlogPost): (Pick<BlogImage, "url" | "alt"> & Partial<BlogImage>) | null {
  if (!post.coverImageUrl) return null;
  const stored = post.images.find((image) => image.url === post.coverImageUrl);
  return {
    url: post.coverImageUrl,
    alt: post.coverImageAlt || stored?.alt || "",
    width: stored?.width,
    height: stored?.height,
  };
}

const BLOG_CRUMB: Crumb = { name: BLOG_TITLE, url: `${SITE_URL}${BLOG_PATH}` };

/** The list's breadcrumb: Home > Blog. */
export const blogBreadcrumb = () => breadcrumbList([HOME_CRUMB, BLOG_CRUMB]);

/** A post's breadcrumb: Home > Blog > the post's title, at its canonical URL. */
export const blogPostBreadcrumb = (post: Pick<BlogPost, "slug" | "title">) =>
  breadcrumbList([HOME_CRUMB, BLOG_CRUMB, { name: post.title, url: absoluteUrl(blogPostPath(post.slug)) }]);

const CURRI = { "@type": "Organization", name: "Curri", url: SITE_URL };

/** The post as a schema.org BlogPosting by Curri. */
export function blogPostingJsonLd(post: BlogPost): Record<string, unknown> {
  const url = absoluteUrl(blogPostPath(post.slug));
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    ...(post.coverImageUrl ? { image: [absoluteUrl(post.coverImageUrl)] } : {}),
    author: CURRI,
    publisher: { ...CURRI, logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` } },
  };
}
