"use client";

import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { DisplayTitle, focusRing } from "@/components/public";
import { BLOG_PATH, formatBlogDate } from "@/app/[locale]/blog/blogSeo";

interface BlogPostHeaderProps {
  title: string;
  /** ISO 8601. */
  publishedAt: string;
  /** ISO 8601. */
  updatedAt: string;
  /** The post's reading time in minutes. */
  minutes: number;
}

/**
 * A post's header: a link back to the blog, the title (the page's only H1)
 * and a meta row with the dates and the reading time. The updated date shows
 * only when it is a later day than the published one.
 */
export default function BlogPostHeader({ title, publishedAt, updatedAt, minutes }: BlogPostHeaderProps) {
  const published = formatBlogDate(publishedAt);
  const updated = formatBlogDate(updatedAt);
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 2,
      }}
    >
      <Link
        component={LocaleLink}
        href={BLOG_PATH}
        variant="overline"
        underline="hover"
        sx={(theme) => ({
          fontFamily: theme.tokens.font.mono,
          fontWeight: 500,
          letterSpacing: "0.13em",
          lineHeight: 1.5,
          color: "primary.text",
          borderRadius: `${theme.tokens.radius.sm}px`,
          "&:focus-visible": focusRing(theme),
        })}
      >
        Blog
      </Link>
      {/* A post title is longer than a hero line: the section size reads better at this width. */}
      <DisplayTitle level={1} sx={(theme) => ({ fontSize: theme.tokens.publicType.section })}>
        {title}
      </DisplayTitle>
      <Typography
        variant="body2"
        sx={[{
          color: "text.secondary"
        }, (theme) => ({
          fontFamily: theme.tokens.font.mono,
          display: "flex",
          flexWrap: "wrap",
          columnGap: 1,
        })]}>
        <time dateTime={publishedAt}>{published}</time>
        {updated !== published && (
          <span>
            {"· Updated "}
            <time dateTime={updatedAt}>{updated}</time>
          </span>
        )}
        <span>· {minutes} min read</span>
      </Typography>
    </Box>
  );
}
