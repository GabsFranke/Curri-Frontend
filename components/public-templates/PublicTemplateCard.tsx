"use client";

import type { MouseEvent, ReactNode } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import EntityCard from "@/components/ui/EntityCard";
import type { PublicTemplate } from "@/components/features/types";
import { REDUCED_MOTION } from "@/lib/motion";
import PaperImage from "./PaperImage";
import { THUMBNAIL_WIDTH } from "./sizes";

export interface PublicTemplateCardProps {
  template: PublicTemplate;
  /** Loads the preview at once (the first cards on the page). */
  eager?: boolean;
  /** Runs on a click on the preview or title; the card stays a link, so the handler decides whether to `preventDefault`. */
  onOpen?: (event: MouseEvent<HTMLElement>) => void;
  /** A row under the title, above the tags (the gallery's Use this template). */
  meta?: ReactNode;
}

/** One template: the gallery's medium card, its preview and title linking to the template's page. */
export default function PublicTemplateCard({ template, eager = false, onOpen, meta }: PublicTemplateCardProps) {
  const t = useTranslations("pages");
  return (
    <Box
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        "& > article": {
          flex: 1,
          transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        },
        "&:hover > article, &:focus-within > article": {
          transform: "translateY(-2px)",
          borderColor: theme.palette.primary.line,
          boxShadow: theme.tokens.shadow.md,
        },
        [REDUCED_MOTION]: { "& > article": { transition: "none", transform: "none !important" } },
      })}
    >
      <EntityCard
        title={template.name}
        href={`/templates/${template.key}`}
        onOpen={onOpen}
        meta={meta}
        thumbnailSize="medium"
        thumbnail={
          <Box
            sx={(theme) => ({ width: THUMBNAIL_WIDTH, flex: "none", boxShadow: theme.tokens.shadow.md, pointerEvents: "none" })}
          >
            <PaperImage src={template.card} alt={t("publicTemplates.card.alt", { name: template.name })} eager={eager} />
          </Box>
        }
        tags={template.styles}
        maxTags={3}
      />
    </Box>
  );
}
