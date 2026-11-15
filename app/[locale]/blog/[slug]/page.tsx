import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import Box from "@mui/material/Box";
import type { BlogPostSummary } from "@/types/blog.types";
import { CtaBand, NAV_HEIGHT, PublicContainer, startFreeLabel } from "@/components/public";
import BlogMarkdown from "@/components/blog/BlogMarkdown";
import BlogPostHeader from "@/components/blog/BlogPostHeader";
import BlogPostNav from "@/components/blog/BlogPostNav";
import RecentPosts from "@/components/blog/RecentPosts";
import { fetchLocalizedBlogPost, fetchLocalizedBlogPosts } from "@/lib/blog/blogServer";
import { readingMinutes } from "@/lib/blog/readingTime";
import { logError } from "@/lib/logger";
import { localizedUrl, pageAlternates, pageOgLocale } from "@/lib/i18n/seo";
import { absoluteUrl, blogLanguages, blogPostPath, blogShareImage, coverImageOf } from "../blogSeo";

/*
 * Rendered on each request (no generateStaticParams), like the list: a
 * build without the backend caches nothing, and a failure is never kept.
 * The post itself is kept by the Next server for BLOG_REVALIDATE_S.
 */

interface BlogPostPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "pages" });
  let found: Awaited<ReturnType<typeof fetchLocalizedBlogPost>>;
  try {
    found = await fetchLocalizedBlogPost(slug, locale);
  } catch (error) {
    // The page reaches its error page; a rejected metadata would render no robots tag at all.
    unstable_rethrow(error);
    return { title: t("blog.title"), robots: { index: false, follow: false } };
  }
  if (!found) {
    return { title: t("blog.postNotFound"), robots: { index: false, follow: false } };
  }
  // The post's language is the locale's when it has a version there, else English.
  const { post, language } = found;
  const path = blogPostPath(post.slug);
  const cover = coverImageOf(post);
  const image = cover ? { ...cover, url: absoluteUrl(cover.url) } : blogShareImage(t);
  // No robots: the root layout's (indexed, large image previews) applies.
  return {
    title: post.title,
    description: post.description,
    alternates: pageAlternates(path, locale, blogLanguages(post.languages)),
    openGraph: {
      type: "article",
      siteName: "Curri",
      ...pageOgLocale(language),
      url: localizedUrl(language, path),
      title: post.title,
      description: post.description,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
      images: [image.url],
    },
  };
}

/** How many other posts the sidebar lists. */
const RECENT_POSTS = 5;

/**
 * The newest posts in `language` other than `slug`, at most RECENT_POSTS. Empty when the
 * list fails (logged): the post shows without them.
 */
async function loadRecentPosts(slug: string, language: string): Promise<BlogPostSummary[]> {
  try {
    // One more than shown, in case this post is among them.
    const { items } = await fetchLocalizedBlogPosts(1, RECENT_POSTS + 1, language);
    return items.filter((item) => item.slug !== slug).slice(0, RECENT_POSTS);
  } catch (error) {
    unstable_rethrow(error);
    logError("Recent blog posts failed", error);
    return [];
  }
}

/**
 * A blog post: its title (the page's only H1), dates, reading time and
 * markdown body, and the posts before and after it; beside it on wide
 * screens (below it on narrow ones), the newest other posts; then a closing
 * call to sign up. Its BlogPosting and breadcrumb JSON-LD are rendered by
 * the root `@structured` slot. An unknown slug is a 404; a failure to read
 * the post reaches `error.tsx`.
 */
export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "pages" });
  const tCommon = await getTranslations({ locale, namespace: "common" });
  const found = await fetchLocalizedBlogPost(slug, locale);
  if (!found) notFound();
  const { post, language } = found;
  const recentPosts = await loadRecentPosts(slug, language);

  return (
    <>
      <PublicContainer
        sx={{
          py: { xs: 3, md: 5 },
          display: { md: "flex" },
          justifyContent: "flex-start",
          alignItems: "flex-start",
          gap: 6,
        }}
      >
        {/* A comfortable line length for the post; the sidebar takes the rest of a wide screen. */}
        <Box sx={{ flex: 1, minWidth: 0, maxWidth: 780 }}>
          <Box component="article">
            <BlogPostHeader
              title={post.title}
              publishedAt={post.publishedAt}
              updatedAt={post.updatedAt}
              minutes={readingMinutes(post.bodyMarkdown)}
            />
            <Box sx={{ mt: 4 }}>
              <BlogMarkdown markdown={post.bodyMarkdown} images={post.images} />
            </Box>
          </Box>
          <BlogPostNav previous={post.previous} next={post.next} />
        </Box>
        {recentPosts.length > 0 && (
          <Box
            sx={{
              width: { md: 300 },
              flexShrink: 0,
              mt: { xs: 6, md: 0 },
              position: { md: "sticky" },
              // Below the sticky navbar and its border, with the same 24px of air.
              top: { md: NAV_HEIGHT + 1 + 24 },
            }}
          >
            <RecentPosts posts={recentPosts} />
          </Box>
        )}
      </PublicContainer>
      <CtaBand
        title={t("blog.cta.title")}
        titleId="blog-cta-title"
        buttonLabel={startFreeLabel(tCommon, locale)}
        micro={t("blog.cta.micro")}
      />
    </>
  );
}
