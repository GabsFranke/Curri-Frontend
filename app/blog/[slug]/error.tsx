"use client";

import React, { startTransition, useEffect } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Box, Link } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import EmptyState from "@/components/ui/EmptyState";
import { NARROW, PublicContainer } from "@/components/public";
import { logError } from "@/lib/logger";

interface BlogPostErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * A blog post's error boundary: the post could not be read (the blog API
 * failed). Its metadata keeps the page out of search indexes. Try again reads
 * it again (the server page is refreshed, then the boundary reset); Back to
 * the blog leaves for the list.
 */
export default function BlogPostError({ error, reset }: BlogPostErrorProps) {
  const router = useRouter();

  useEffect(() => {
    logError("Blog post page failed", error);
  }, [error]);

  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <PublicContainer sx={{ pt: 8, pb: 12, [NARROW]: { pt: 5, pb: 8 } }}>
      <EmptyState
        icon={<ErrorOutlineIcon />}
        title="This post could not be loaded"
        description="Something went wrong on our side. Please try again in a moment."
        action={{ label: "Try again", onClick: retry }}
      />
      <Box sx={{ textAlign: "center" }}>
        <Link component={NextLink} href="/blog" underline="hover" sx={{ color: "primary.text" }}>
          Back to the blog
        </Link>
      </Box>
    </PublicContainer>
  );
}
