import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import Box from "@mui/material/Box";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import EmptyState from "@/components/ui/EmptyState";
import { DisplayTitle, Lede, NARROW, PublicContainer } from "@/components/public";
import BlogPostCard from "@/components/blog/BlogPostCard";
import BlogPagination from "@/components/blog/BlogPagination";
import { BLOG_MAX_PAGE, BLOG_PAGE_SIZE, fetchLocalizedBlogPosts, type LocalizedBlogPosts } from "@/lib/blog/blogServer";
import { logError } from "@/lib/logger";
import type { RawSearchParams } from "@/app/[locale]/jobs/jobsRoutes";
import { routing } from "@/i18n/routing";
import { localePath, localizedUrl, pageAlternates, pageOgLocale } from "@/lib/i18n/seo";
import { blogLanguages, blogPageHref, blogShareImage } from "./blogSeo";

/*
 * Rendered on each request (reading `searchParams` makes it dynamic), never
 * prerendered: a build without the backend caches no page, and a failed
 * request shows its message to that visitor only. The posts themselves are
 * kept by the Next server for BLOG_REVALIDATE_S (only 200 answers are kept).
 */

interface BlogPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
}

/** `?page=N` as a page number; anything else is the first page. */
function parsePage(raw: RawSearchParams[string]): number {
  const page = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isSafeInteger(page) && page > 1 ? page : 1;
}

export async function generateMetadata({ params, searchParams }: BlogPageProps): Promise<Metadata> {
  const { locale } = await params;
  const page = parsePage((await searchParams).page);
  if (page > BLOG_MAX_PAGE) notFound();
  const t = await getTranslations({ locale, namespace: "pages" });
  const title = page > 1 ? t("blog.pageTitle", { page }) : t("blog.title");
  // The root layout's template adds " | Curri" to the title; the share cards name the site themselves.
  const shareTitle = t("blog.shareTitle", { title });
  const description = t("blog.description");
  const shareImage = blogShareImage(t);
  const path = blogPageHref(page);
  // The page's posts decide its languages: the locale's own when it has posts, else the English ones.
  let languages = blogLanguages();
  let content: string = routing.defaultLocale;
  let failed = false;
  try {
    const list = await fetchLocalizedBlogPosts(page, BLOG_PAGE_SIZE, locale);
    languages = blogLanguages(list.languagesWithPosts);
    content = list.language;
  } catch (error) {
    // The page shows the failure; its message is no page to index.
    unstable_rethrow(error);
    failed = true;
  }
  return {
    title,
    description,
    alternates: pageAlternates(path, locale, languages),
    openGraph: {
      type: "website",
      siteName: "Curri",
      ...pageOgLocale(content),
      url: localizedUrl(content, path),
      title: shareTitle,
      description,
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description,
      images: [shareImage.url],
    },
    ...(failed ? { robots: { index: false, follow: false } } : {}),
  };
}

/** The page's posts, or null when the backend failed (logged). */
async function loadPosts(page: number, locale: string): Promise<LocalizedBlogPosts | null> {
  try {
    return await fetchLocalizedBlogPosts(page, BLOG_PAGE_SIZE, locale);
  } catch (error) {
    unstable_rethrow(error);
    logError("Blog posts failed", error);
    return null;
  }
}

/** Three columns, two below the md breakpoint, one on phones. */
const GRID_SX = {
  display: "grid",
  gap: 3,
  gridTemplateColumns: {
    xs: "repeat(2, minmax(0, 1fr))",
    md: "repeat(3, minmax(0, 1fr))",
  },
  [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
};

/**
 * The blog: its newest posts as cards, 12 to a page, the first page's newest
 * one featured above the grid. A page past the last one is a 404, and so is
 * one past the backend's largest (no request).
 */
export default async function BlogPage({ params, searchParams }: BlogPageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pages" });
  const page = parsePage((await searchParams).page);
  if (page > BLOG_MAX_PAGE) notFound();
  const data = await loadPosts(page, locale);
  if (data && data.items.length === 0 && page > 1) notFound();

  const featured = page === 1 ? data?.items[0] : undefined;
  const gridPosts = (featured ? data?.items.slice(1) : data?.items) ?? [];

  return (
    <PublicContainer sx={{ pt: 8, pb: 12, [NARROW]: { pt: 5, pb: 8 } }}>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 2,
          mb: 6,
          [NARROW]: { mb: 4 },
        }}
      >
        <DisplayTitle level={1} eyebrow={t("blog.list.eyebrow")}>
          {t("blog.list.heading")}
        </DisplayTitle>
        <Lede>{t("blog.list.lede")}</Lede>
      </Box>
      {!data ? (
        <EmptyState
          icon={<ErrorOutlineIcon />}
          title={t("blog.list.loadFailedTitle")}
          description={t("blog.list.loadFailedText")}
        />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<ArticleOutlinedIcon />}
          title={t("blog.list.emptyTitle")}
          description={t("blog.list.emptyText")}
          action={{ label: t("blog.list.emptyAction"), href: localePath(locale, "/features") }}
        />
      ) : (
        <>
          {featured && (
            <Box sx={{ mb: 3 }}>
              <BlogPostCard post={featured} featured />
            </Box>
          )}
          {gridPosts.length > 0 && (
            <Box sx={GRID_SX}>
              {gridPosts.map((post) => (
                <BlogPostCard key={post.slug} post={post} />
              ))}
            </Box>
          )}
          <BlogPagination page={page} pageSize={data.pageSize} total={data.total} />
        </>
      )}
    </PublicContainer>
  );
}
