import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import type { BlogPostList } from "@/types/blog.types";
import { EmptyState } from "@/components/jobs";
import BlogPostCard from "@/components/blog/BlogPostCard";
import BlogPagination from "@/components/blog/BlogPagination";
import { BLOG_MAX_PAGE, fetchBlogPosts } from "@/lib/blog/blogServer";
import { logError } from "@/lib/logger";
import { SITE_URL, type RawSearchParams } from "@/app/jobs/jobsRoutes";
import { BLOG_DESCRIPTION, BLOG_SHARE_IMAGE, BLOG_TITLE, blogPageHref } from "./blogSeo";

/*
 * Rendered on each request (reading `searchParams` makes it dynamic), never
 * prerendered: a build without the backend caches no page, and a failed
 * request shows its message to that visitor only. The posts themselves are
 * kept by the Next server for BLOG_REVALIDATE_S (only 200 answers are kept).
 */

interface BlogPageProps {
  searchParams: Promise<RawSearchParams>;
}

/** `?page=N` as a page number; anything else is the first page. */
function parsePage(raw: RawSearchParams[string]): number {
  const page = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isSafeInteger(page) && page > 1 ? page : 1;
}

export async function generateMetadata({ searchParams }: BlogPageProps): Promise<Metadata> {
  const page = parsePage((await searchParams).page);
  if (page > BLOG_MAX_PAGE) notFound();
  const title = page > 1 ? `${BLOG_TITLE}: Page ${page}` : BLOG_TITLE;
  // The root layout's template adds " | Curri" to the title; the share cards name the site themselves.
  const shareTitle = `Curri ${title}`;
  const canonical = `${SITE_URL}${blogPageHref(page)}`;
  let failed = false;
  try {
    await fetchBlogPosts(page);
  } catch (error) {
    // The page shows the failure; its message is no page to index.
    unstable_rethrow(error);
    failed = true;
  }
  return {
    title,
    description: BLOG_DESCRIPTION,
    alternates: { canonical },
    openGraph: {
      type: "website",
      siteName: "Curri",
      url: canonical,
      title: shareTitle,
      description: BLOG_DESCRIPTION,
      images: [BLOG_SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description: BLOG_DESCRIPTION,
      images: [BLOG_SHARE_IMAGE.url],
    },
    ...(failed ? { robots: { index: false, follow: false } } : {}),
  };
}

/** The page's posts, or null when the backend failed (logged). */
async function loadPosts(page: number): Promise<BlogPostList | null> {
  try {
    return await fetchBlogPosts(page);
  } catch (error) {
    unstable_rethrow(error);
    logError("Blog posts failed", error);
    return null;
  }
}

/**
 * The blog: its newest posts as cards, 12 to a page. A page past the last
 * one is a 404, and so is one past the backend's largest (no request).
 */
export default async function BlogPage({ searchParams }: BlogPageProps) {
  const page = parsePage((await searchParams).page);
  if (page > BLOG_MAX_PAGE) notFound();
  const data = await loadPosts(page);
  if (data && data.items.length === 0 && page > 1) notFound();

  return (
    <Box sx={{ bgcolor: "background.default" }}>
      <Box
        sx={{
          bgcolor: "background.paper",
          pt: { xs: 4, md: 6 },
          pb: { xs: 3, md: 4 },
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Container maxWidth="md">
          <Typography
            component="h1"
            variant="h2"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", fontSize: { xs: "2.5rem", md: "3.5rem" } }}
          >
            Curri Blog
          </Typography>
          <Typography
            variant="h5"
            align="center"
            color="text.secondary"
            sx={{ fontSize: { xs: "1.125rem", md: "1.375rem" } }}
          >
            Career advice, resume guides and walkthroughs of Curri, written for job seekers.
          </Typography>
        </Container>
      </Box>
      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
        {!data ? (
          <EmptyState
            icon={<ErrorOutlineIcon />}
            title="The blog could not be loaded"
            message="Something went wrong on our side. Please try again in a few minutes."
          />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<ArticleOutlinedIcon />}
            title="No posts yet"
            message="Guides and career advice are on their way. In the meantime, see what Curri can do."
            action={{ label: "Explore features", href: "/features" }}
          />
        ) : (
          <>
            <Grid container spacing={4}>
              {data.items.map((post) => (
                <Grid key={post.slug} size={{ xs: 12, sm: 6, md: 4 }}>
                  <BlogPostCard post={post} />
                </Grid>
              ))}
            </Grid>
            <BlogPagination page={page} pageSize={data.pageSize} total={data.total} />
          </>
        )}
      </Container>
    </Box>
  );
}
