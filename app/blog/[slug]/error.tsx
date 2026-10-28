"use client";

import React, { startTransition, useEffect } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Container, Link } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { EmptyState } from "@/components/jobs";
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
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 5 } }}>
      <EmptyState
        icon={<ErrorOutlineIcon />}
        title="This post could not be loaded"
        message="Something went wrong on our side. Please try again in a moment."
        action={{ label: "Try again", onClick: retry }}
      >
        <Link component={NextLink} href="/blog" underline="hover">
          Back to the blog
        </Link>
      </EmptyState>
    </Container>
  );
}
