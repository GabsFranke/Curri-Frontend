/**
 * The blog's URLs, dates, and what search engines read about it: the list's
 * title and description, the share image, and the JSON-LD of a post. Shared
 * by the pages, the `@structured` slot and the client components (no
 * server-only imports here).
 */
import type { BlogImage, BlogPost } from "@/types/blog.types";
import { routing } from "@/i18n/routing";
import { SITE_URL, canonicalLocale, inLanguage, localizedUrl } from "@/lib/i18n/seo";
import { intlLocale } from "@/lib/i18n/format";
import { breadcrumbList, type Crumb } from "@/app/[locale]/jobs/boardSeo";
import type { PagesTranslator } from "@/app/[locale]/features/featureContent";

/**
 * The languages the blog's posts are written in. A blog page read in another locale names the page in
 * one of these as its canonical, share card URL and JSON-LD, so its English posts are never announced as
 * another language's.
 */
export const BLOG_LOCALES: readonly string[] = [routing.defaultLocale];

/** The locale of a blog page's canonical, share card and JSON-LD, for a visitor reading in `locale`. */
export const blogContentLocale = (locale: string) => canonicalLocale(locale, BLOG_LOCALES);

export const BLOG_PATH = "/blog";

/** The root layout's share image, for a page without a cover (a page's `openGraph` replaces the layout's). */
export const blogShareImage = (t: PagesTranslator) => ({
  url: `${SITE_URL}/og-image.png`,
  width: 1200,
  height: 630,
  alt: t("blog.shareImageAlt"),
});

/** A page of the list: `/blog` for the first, `/blog?page=N` after it. */
export const blogPageHref = (page: number) => (page > 1 ? `${BLOG_PATH}?page=${page}` : BLOG_PATH);

export const blogPostPath = (slug: string) => `${BLOG_PATH}/${slug}`;

/** A site path as an absolute production URL, for the files and images that have no locale (share cards and JSON-LD need one). */
export const absoluteUrl = (path: string) => new URL(path, SITE_URL).toString();

/** A post's date as the blog shows it in `locale` ("October 26, 2026" in English), the UTC day, so the server and the browser agree. */
export const formatBlogDate = (iso: string, locale: string) =>
  new Date(iso).toLocaleDateString(intlLocale(locale), { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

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

const homeCrumb = (locale: string, t: PagesTranslator): Crumb => ({
  name: t("blog.breadcrumb.home"),
  url: localizedUrl(locale, "/"),
});
const blogCrumb = (locale: string, t: PagesTranslator): Crumb => ({
  name: t("blog.title"),
  url: localizedUrl(locale, BLOG_PATH),
});

/** The list's breadcrumb: Home > Blog, named in the language of `t`, at the URLs of the blog's language for a visitor reading in `locale`. */
export const blogBreadcrumb = (locale: string, t: PagesTranslator) => {
  const content = blogContentLocale(locale);
  return breadcrumbList([homeCrumb(content, t), blogCrumb(content, t)]);
};

/** A post's breadcrumb: Home > Blog > the post's title, at its canonical URL. */
export const blogPostBreadcrumb = (post: Pick<BlogPost, "slug" | "title">, locale: string, t: PagesTranslator) => {
  const content = blogContentLocale(locale);
  return breadcrumbList([
    homeCrumb(content, t),
    blogCrumb(content, t),
    { name: post.title, url: localizedUrl(content, blogPostPath(post.slug)) },
  ]);
};

const CURRI = { "@type": "Organization", name: "Curri", url: SITE_URL };

/** The post as a schema.org BlogPosting by Curri, at its canonical URL. */
export function blogPostingJsonLd(post: BlogPost, locale: string): Record<string, unknown> {
  const content = blogContentLocale(locale);
  const url = localizedUrl(content, blogPostPath(post.slug));
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    url,
    ...inLanguage(content),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    ...(post.coverImageUrl ? { image: [absoluteUrl(post.coverImageUrl)] } : {}),
    author: CURRI,
    publisher: { ...CURRI, logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` } },
  };
}
