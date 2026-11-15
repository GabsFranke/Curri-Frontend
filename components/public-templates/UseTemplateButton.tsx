"use client";

import { useUser } from "@auth0/nextjs-auth0";
import { useLocale, useTranslations } from "next-intl";
import Button from "@mui/material/Button";
import { templateHref } from "./templateLinks";

/** Use this template: New CV with the template chosen, through sign-up when the visitor is not signed in. */
export default function UseTemplateButton({ templateId }: { templateId: string }) {
  const { user } = useUser();
  const locale = useLocale();
  const t = useTranslations("pages");
  return (
    <Button variant="contained" size="large" href={templateHref(templateId, Boolean(user), locale)} sx={{ height: 48, px: 2.5 }}>
      {t("publicTemplates.strip.useTemplate")}
    </Button>
  );
}
