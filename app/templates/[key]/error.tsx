"use client";

import React, { startTransition, useEffect } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Box, Link } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import EmptyState from "@/components/ui/EmptyState";
import { NARROW, PublicContainer } from "@/components/public";
import { logError } from "@/lib/logger";

interface TemplatePageErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * A template page's error boundary: the template could not be read (the
 * backend failed). Its metadata keeps the page out of search indexes. Try
 * again reads it again (the server page is refreshed, then the boundary
 * reset); All templates leaves for the list.
 */
export default function TemplatePageError({ error, reset }: TemplatePageErrorProps) {
  const router = useRouter();

  useEffect(() => {
    logError("Template page failed", error);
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
        title="This template could not be loaded"
        description="Something went wrong on our side. Please try again in a moment."
        action={{ label: "Try again", onClick: retry }}
      />
      <Box sx={{ textAlign: "center" }}>
        <Link component={NextLink} href="/templates" underline="hover" sx={{ color: "primary.text" }}>
          All templates
        </Link>
      </Box>
    </PublicContainer>
  );
}
