import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { BlogPostSummary } from "@/types/blog.types";
import { blogPostPath, formatBlogDate } from "@/app/[locale]/blog/blogSeo";
import BlogLink from "./BlogLink";

interface RecentPostsProps {
  posts: BlogPostSummary[];
}

/** A post page's "Recent posts": titles linking to the posts, with their dates. */
export default function RecentPosts({ posts }: RecentPostsProps) {
  const locale = useLocale();
  const t = useTranslations("pages");
  return (
    <Box component="aside" aria-labelledby="recent-posts-heading">
      <Typography id="recent-posts-heading" component="h2" variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
        {t("blog.recent")}
      </Typography>
      <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        {posts.map((post) => (
          <Box component="li" key={post.slug} sx={{ pb: 2, borderBottom: 1, borderColor: "divider" }}>
            <BlogLink
              href={blogPostPath(post.slug)}
              underline="hover"
              color="text.primary"
              variant="body2"
              sx={{ display: "block", fontWeight: 600, lineHeight: 1.4 }}
            >
              {post.title}
            </BlogLink>
            <Typography variant="caption" component="time" dateTime={post.publishedAt} sx={{ color: "text.secondary" }}>
              {formatBlogDate(post.publishedAt, locale)}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
