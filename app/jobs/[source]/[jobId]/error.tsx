"use client";

import React, { startTransition, useEffect } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Box, Link } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import EmptyState from "@/components/ui/EmptyState";
import { NARROW, PublicContainer } from "@/components/public";
import { logError } from "@/lib/logger";

interface JobDetailErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * The job detail page's error boundary: the job could not be read (the jobs
 * API failed; a rate limit the page shows itself). Try again reads it again
 * (the server page is refreshed, then the boundary reset); Back to jobs
 * leaves for the board.
 */
export default function JobDetailError({ error, reset }: JobDetailErrorProps) {
  const router = useRouter();

  useEffect(() => {
    logError("Job detail page failed", error);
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
        title="This job could not be loaded"
        description="Something went wrong on our side. Please try again in a moment."
        action={{ label: "Try again", onClick: retry }}
      />
      <Box sx={{ textAlign: "center" }}>
        <Link component={NextLink} href="/jobs" underline="hover" sx={{ color: "primary.text" }}>
          Back to jobs
        </Link>
      </Box>
    </PublicContainer>
  );
}
