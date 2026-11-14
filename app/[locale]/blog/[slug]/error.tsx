"use client";

import { startTransition, useEffect } from "react";
import { Link as LocaleLink, useRouter } from "@/i18n/navigation";
import { Box, Link } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import EmptyState from "@/components/ui/EmptyState";
import { NARROW, PublicContainer } from "@/components/public";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("common");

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
        title={t("routeErrors.blog.title")}
        description={t("routeErrors.description")}
        action={{ label: t("routeErrors.tryAgain"), onClick: retry }}
      />
      <Box sx={{ textAlign: "center" }}>
        <Link component={LocaleLink} href="/blog" underline="hover" sx={{ color: "primary.text" }}>
          {t("routeErrors.blog.back")}
        </Link>
      </Box>
    </PublicContainer>
  );
}
