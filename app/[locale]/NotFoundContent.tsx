"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import { DisplayTitle, Lede, NARROW, PublicSection } from "@/components/public";
import NotFoundActions from "./NotFoundActions";

/** The 404's title, sentence and buttons. Read from the provider's messages, so the global 404 (no request locale) can show it too. */
export default function NotFoundContent() {
  const t = useTranslations("common");
  return (
    <PublicSection labelledBy="not-found-title" sx={{ pt: 8, [NARROW]: { pt: 5 } }}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "44rem" }}>
        <DisplayTitle level={1} id="not-found-title" eyebrow="404">
          {t("notFound.title")}
        </DisplayTitle>
        <Lede>{t("notFound.body")}</Lede>
        <NotFoundActions />
      </Box>
    </PublicSection>
  );
}
