"use client";

import { startTransition, useEffect } from "react";
import { Link as LocaleLink, useRouter } from "@/i18n/navigation";
import { Box, Link } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import EmptyState from "@/components/ui/EmptyState";
import { NARROW, PublicContainer } from "@/components/public";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("common");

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
        title={t("routeErrors.job.title")}
        description={t("routeErrors.description")}
        action={{ label: t("routeErrors.tryAgain"), onClick: retry }}
      />
      <Box sx={{ textAlign: "center" }}>
        <Link component={LocaleLink} href="/jobs" underline="hover" sx={{ color: "primary.text" }}>
          {t("routeErrors.job.back")}
        </Link>
      </Box>
    </PublicContainer>
  );
}
