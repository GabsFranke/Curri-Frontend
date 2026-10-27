import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import type { BlogPost, BlogPostSummary } from "@/types/blog.types";
import BlogLink from "@/components/blog/BlogLink";
import BlogMarkdown from "@/components/blog/BlogMarkdown";
import BlogPostNav from "@/components/blog/BlogPostNav";
import RecentPosts from "@/components/blog/RecentPosts";
import { fetchBlogPost, fetchBlogPosts } from "@/lib/blog/blogServer";
import { logError } from "@/lib/logger";
import {
  BLOG_PATH,
  BLOG_SHARE_IMAGE,
  BLOG_SIGN_UP_HREF,
  BLOG_TITLE,
  absoluteUrl,
  blogPostPath,
  coverImageOf,
  formatBlogDate,
} from "../blogSeo";

/*
 * Rendered on each request (no generateStaticParams), like the list: a
 * build without the backend caches nothing, and a failure is never kept.
 * The post itself is kept by the Next server for BLOG_REVALIDATE_S.
 */

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  let post: BlogPost | null;
  try {
    post = await fetchBlogPost(slug);
  } catch (error) {
    // The page reaches its error page; a rejected metadata would render no robots tag at all.
    unstable_rethrow(error);
    return { title: BLOG_TITLE, robots: { index: false, follow: false } };
  }
  if (!post) {
    return { title: "Post not found", robots: { index: false, follow: false } };
  }
  const url = absoluteUrl(blogPostPath(post.slug));
  const cover = coverImageOf(post);
  const image = cover ? { ...cover, url: absoluteUrl(cover.url) } : BLOG_SHARE_IMAGE;
  // No robots: the root layout's (indexed, large image previews) applies.
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: "Curri",
      url,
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
 * The newest posts other than `slug`, at most RECENT_POSTS. Empty when the
 * list fails (logged): the post shows without them.
 */
async function loadRecentPosts(slug: string): Promise<BlogPostSummary[]> {
  try {
    // One more than shown, in case this post is among them.
    const { items } = await fetchBlogPosts(1, RECENT_POSTS + 1);
    return items.filter((item) => item.slug !== slug).slice(0, RECENT_POSTS);
  } catch (error) {
    unstable_rethrow(error);
    logError("Recent blog posts failed", error);
    return [];
  }
}

/**
 * A blog post: its title (the page's only H1), dates, cover and markdown
 * body, the posts before and after it, and a call to sign up; beside it on
 * wide screens (below it on narrow ones), the newest other posts. Its
 * BlogPosting and breadcrumb JSON-LD are rendered by the root `@structured`
 * slot. An unknown slug is a 404; a failure to read the post reaches
 * `error.tsx`.
 */
export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const [post, recentPosts] = await Promise.all([fetchBlogPost(slug), loadRecentPosts(slug)]);
  if (!post) notFound();

  const cover = coverImageOf(post);
  const updated = formatBlogDate(post.updatedAt);
  const published = formatBlogDate(post.publishedAt);

  return (
    <Container
      maxWidth="lg"
      sx={{
        py: { xs: 3, md: 5 },
        display: { md: "flex" },
        justifyContent: "center",
        alignItems: "flex-start",
        gap: 6,
      }}
    >
      {/* A comfortable line length for the post; the sidebar takes the rest of a wide screen. */}
      <Box sx={{ flex: 1, minWidth: 0, maxWidth: 780 }}>
        <Box component="article">
          <BlogLink href={BLOG_PATH} underline="hover" variant="body2" sx={{ fontWeight: 600 }}>
            Blog
          </BlogLink>
          <Typography
            component="h1"
            variant="h3"
            color="text.primary"
            sx={{ fontWeight: "bold", mt: 1, mb: 2, fontSize: { xs: "2rem", md: "2.75rem" } }}
          >
            {post.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            <time dateTime={post.publishedAt}>{published}</time>
            {updated !== published && (
              <>
                {" · Updated "}
                <time dateTime={post.updatedAt}>{updated}</time>
              </>
            )}
          </Typography>
          {cover && (
            // The img keeps its width and height attributes (a Box would turn them into CSS).
            <Box sx={{ mt: 3, "& img": { display: "block", width: "100%", height: "auto", borderRadius: 2 } }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- served as stored through the /blog/images rewrite; its width and height attributes reserve its space */}
              <img src={cover.url} alt={cover.alt} width={cover.width} height={cover.height} fetchPriority="high" />
            </Box>
          )}
          <Box sx={{ mt: 4 }}>
            <BlogMarkdown markdown={post.bodyMarkdown} images={post.images} />
          </Box>
        </Box>
        <BlogPostNav previous={post.previous} next={post.next} />
        <Box
          component="aside"
          sx={{
            mt: 6,
            p: { xs: 3, md: 4 },
            borderRadius: 2,
            border: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
            textAlign: "center",
          }}
        >
          <Typography component="h2" variant="h5" color="text.primary" sx={{ fontWeight: "bold", mb: 1 }}>
            Tailor your CV to every job with Curri
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Upload your CV, paste a job description and get a resume tailored to it in minutes.
          </Typography>
          {/* A plain link, as on job pages: the Auth0 route is not a page to prefetch. */}
          <Button href={BLOG_SIGN_UP_HREF} variant="contained" color="primary" size="large">
            Get Started
          </Button>
        </Box>
      </Box>
      {recentPosts.length > 0 && (
        <Box
          sx={{
            width: { md: 300 },
            flexShrink: 0,
            mt: { xs: 6, md: 0 },
            position: { md: "sticky" },
            top: { md: 24 },
          }}
        >
          <RecentPosts posts={recentPosts} />
        </Box>
      )}
    </Container>
  );
}
