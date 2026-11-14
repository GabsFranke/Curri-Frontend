"use client";

import { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import EmptyState from "@/components/ui/EmptyState";
import Page from "@/components/ui/patterns/Page";
import { getPathname } from "@/i18n/navigation";
import { logError } from "@/lib/logger";
import { clearSignedInStorage } from "@/lib/signedInStorage";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("app.dashboardError");

  useEffect(() => {
    logError("Dashboard page failed", error);
  }, [error]);

  return (
    <Page>
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, py: { xs: 2, md: 6 } }}>
        <EmptyState
          icon={<ErrorOutlineIcon />}
          title={t("title")}
          description={error.message || t("fallbackMessage")}
        />
        <Typography
          variant="body2"
          align="center"
          sx={{
            color: "text.secondary",
            maxWidth: "26rem"
          }}>
          {t("signedUpHint")}
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "center" }}>
          <Button variant="contained" onClick={reset}>
            {t("tryAgain")}
          </Button>
          <Button href="/auth/logout" onClick={clearSignedInStorage}>
            {t("logOut")}
          </Button>
          <Button href={getPathname({ href: "/", locale })}>{t("goHome")}</Button>
        </Box>
      </Box>
    </Page>
  );
}
