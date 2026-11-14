"use client";

import { useId, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { MouseEvent } from "react";
import { useUser } from "@auth0/nextjs-auth0";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { GALLERY_THUMBNAIL_WIDTH } from "@/components/dashboard/cv-gallery/CVGalleryGroup";
import TemplatePreview from "@/components/dashboard/templates/gallery/TemplatePreview";
import type { PublicTemplate } from "@/components/features/types";
import ArrowLink from "@/components/landing/ArrowLink";
import { isPlainClick } from "@/components/jobs/plainClick";
import { Marquee, PublicContainer, PublicSection, SectionHead, startFreeHref, startFreeLabel } from "@/components/public";
import EntityCard from "@/components/ui/EntityCard";
import { REDUCED_MOTION } from "@/lib/motion";
import PaperImage from "./PaperImage";
import { localePath } from "@/lib/i18n/seo";
import { templateHref, toListItem } from "./templateLinks";

/** Seconds the loop takes per card: 12 cards take about 70 s, and the speed stays as the catalogue grows. */
const SECONDS_PER_CARD = 70 / 12;
/** How many cards, from the start of the first copy, load their previews at once. */
const EAGER_CARDS = 4;

interface StripCardProps {
  template: PublicTemplate;
  eager: boolean;
  signedIn: boolean;
  onOpen: (event: MouseEvent<HTMLElement>) => void;
}

/** One template: a compact card whose preview and title link to the template's page, with the soft Use this template button. */
function StripCard({ template, eager, signedIn, onOpen }: StripCardProps) {
  const locale = useLocale();
  const t = useTranslations("pages");
  return (
    <Box sx={{ width: 244, flex: "none", display: "flex", "& > article": { flex: 1 } }}>
      <EntityCard
        title={template.name}
        href={`/templates/${template.key}`}
        onOpen={onOpen}
        thumbnail={
          <Box
            sx={(theme) => ({
              width: GALLERY_THUMBNAIL_WIDTH,
              flex: "none",
              boxShadow: theme.tokens.shadow.md,
              pointerEvents: "none",
            })}
          >
            <PaperImage src={template.card} alt={t("publicTemplates.card.alt", { name: template.name })} eager={eager} />
          </Box>
        }
        meta={
          <Button
            href={templateHref(template.id, signedIn, locale)}
            size="small"
            fullWidth
            sx={(theme) => ({
              color: "primary.text",
              bgcolor: "primary.soft",
              border: `1px solid ${theme.palette.primary.line}`,
              "&:hover": { bgcolor: "primary.soft", borderColor: "primary.main" },
            })}
          >
            {t("publicTemplates.strip.useTemplate")}
          </Button>
        }
      />
    </Box>
  );
}

export interface TemplatesStripProps {
  templates: PublicTemplate[];
}

/**
 * The templates band of /templates: how many templates there are, a Pause
 * button and a marquee of cards that stops on hover and focus. Each card is a
 * link to the template's own page (so search engines find every page); a plain
 * click opens the large preview instead, which steps through the same cards.
 * Use this template goes to New CV with the template chosen, through sign-up
 * when the visitor is not signed in.
 */
export default function TemplatesStrip({ templates }: TemplatesStripProps) {
  const locale = useLocale();
  const t = useTranslations("pages");
  const tCommon = useTranslations("common");
  const [paused, setPaused] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [index, setIndex] = useState(0);
  const marqueeId = useId();
  const { user } = useUser();
  const signedIn = Boolean(user);
  const items = useMemo(() => templates.map(toListItem), [templates]);
  const keyById = useMemo(() => new Map(templates.map((template) => [template.id, template.key])), [templates]);

  return (
    <PublicSection id="templates" alt bleed labelledBy="templates-title">
      <PublicContainer>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
          <SectionHead
            eyebrow={t("publicTemplates.strip.gallery")}
            title={t("publicTemplates.strip.count", { count: templates.length })}
            titleId="templates-title"
            text={t("publicTemplates.strip.text")}
            sx={{ mb: 0 }}
          />
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              aria-controls={marqueeId}
              startIcon={paused ? <PlayArrowIcon /> : <PauseIcon />}
              onClick={() => setPaused((value) => !value)}
              sx={{ borderColor: "divider", [REDUCED_MOTION]: { display: "none" } }}
            >
              {paused ? t("publicTemplates.strip.play") : t("publicTemplates.strip.pause")}
            </Button>
            <ArrowLink href={startFreeHref(locale)}>{startFreeLabel(tCommon, locale)}</ArrowLink>
          </Box>
        </Box>
      </PublicContainer>
      <Marquee
        id={marqueeId}
        label={t("publicTemplates.strip.marquee")}
        testId="templates-marquee"
        paused={paused}
        duration={templates.length * SECONDS_PER_CARD}
      >
        {(copy) =>
          templates.map((template, position) => (
            <StripCard
              key={template.id}
              template={template}
              eager={!copy && position < EAGER_CARDS}
              signedIn={signedIn}
              onOpen={(event) => {
                // A ctrl, cmd, shift or middle click is the browser's: the template's page opens in a new tab.
                if (!isPlainClick(event)) return;
                event.preventDefault();
                setIndex(position);
                setPreviewing(true);
              }}
            />
          ))
        }
      </Marquee>
      <TemplatePreview
        list={previewing ? { total: items.length } : null}
        items={items}
        index={index}
        opened={null}
        onIndexChange={setIndex}
        onClose={() => setPreviewing(false)}
        actions={(template) => (
          <>
            <Button size="small" color="inherit" href={localePath(locale, `/templates/${keyById.get(template.id)}`)} sx={{ whiteSpace: "nowrap" }}>
              {t("publicTemplates.strip.templatePage")}
            </Button>
            <Button size="small" variant="contained" href={templateHref(template.id, signedIn, locale)} sx={{ whiteSpace: "nowrap" }}>
              {t("publicTemplates.strip.useTemplate")}
            </Button>
          </>
        )}
      />
    </PublicSection>
  );
}
