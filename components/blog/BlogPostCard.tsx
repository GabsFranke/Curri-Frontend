"use client";

import { useLocale } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { BlogPostSummary } from "@/types/blog.types";
import { blogPostPath, formatBlogDate } from "@/app/[locale]/blog/blogSeo";
import { focusRing } from "@/components/public";
import BlogCover from "./BlogCover";

interface BlogPostCardProps {
  post: BlogPostSummary;
  /** The newest post, above the grid: full width, its cover beside the text on wide screens (above it on narrow ones). */
  featured?: boolean;
}

/** A post in the blog's list: cover, title, excerpt and date, the whole card linking to the post. */
export default function BlogPostCard({ post, featured = false }: BlogPostCardProps) {
  const locale = useLocale();
  return (
    <Box component="article" sx={{ height: "100%" }}>
      <Box
        component={LocaleLink}
        href={blogPostPath(post.slug)}
        sx={(theme) => ({
          height: "100%",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          bgcolor: "background.paper",
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: `${theme.tokens.radius.lg}px`,
          color: "text.primary",
          textDecoration: "none",
          transition: `border-color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
          "& h2": {
            transition: `color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
          },
          "&:hover": { borderColor: "primary.line" },
          "&:hover h2": { color: "primary.text" },
          "&:focus-visible": focusRing(theme),
          ...(featured && {
            [theme.breakpoints.up("md")]: {
              display: "grid",
              gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 1fr)",
            },
          }),
        })}
      >
        <BlogCover
          src={post.coverImageUrl}
          alt={post.coverImageAlt}
          priority={featured}
          // Beside the text, the cover fills the card's height.
          sx={
            featured
              ? (theme) => ({
                  [theme.breakpoints.up("md")]: {
                    height: "100%",
                    minHeight: 360,
                    aspectRatio: "auto",
                  },
                })
              : undefined
          }
        />
        <Box
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            gap: featured ? 1.5 : 1,
            p: featured ? { xs: 2.5, md: 5 } : 2.5,
            justifyContent: featured ? { md: "center" } : undefined,
          }}
        >
          <Typography component="h2" variant={featured ? "h2" : "h5"} sx={{ textWrap: "balance" }}>
            {post.title}
          </Typography>
          <Typography variant={featured ? "body1" : "body2"} sx={{ color: "text.secondary" }}>
            {post.excerpt}
          </Typography>
          <Typography
            variant="caption"
            component="time"
            dateTime={post.publishedAt}
            sx={[{
              color: "text.secondary"
            }, (theme) => ({
              mt: featured ? 1 : "auto",
              pt: 1,
              fontFamily: theme.tokens.font.mono,
              fontWeight: 400,
            })]}>
            {formatBlogDate(post.publishedAt, locale)}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
