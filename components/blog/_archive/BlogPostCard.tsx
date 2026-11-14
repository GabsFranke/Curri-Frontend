"use client";

import NextLink from "next/link";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { stylePatterns } from "@/styles/themeUtils";
import type { BlogPostSummary } from "@/types/blog.types";
import { blogPostPath, formatBlogDate } from "@/app/[locale]/blog/blogSeo";

interface BlogPostCardProps {
  post: BlogPostSummary;
}

/** A post in the blog's list: cover, title, excerpt and date, the whole card linking to the post. */
export default function BlogPostCard({ post }: BlogPostCardProps) {
  const theme = useTheme();

  return (
    <Card component="article" sx={{ height: "100%", ...stylePatterns.card(theme) }}>
      <CardActionArea
        component={NextLink}
        href={blogPostPath(post.slug)}
        sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}
      >
        {post.coverImageUrl && (
          <Box
            component="img"
            src={post.coverImageUrl}
            alt={post.coverImageAlt ?? ""}
            loading="lazy"
            decoding="async"
            sx={{ display: "block", width: "100%", aspectRatio: "16 / 9", objectFit: "cover", bgcolor: "action.hover" }}
          />
        )}
        <CardContent sx={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography variant="caption" color="text.secondary" component="time" dateTime={post.publishedAt}>
            {formatBlogDate(post.publishedAt)}
          </Typography>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
            {post.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {post.excerpt}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}
