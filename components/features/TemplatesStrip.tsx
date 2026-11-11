"use client";

import { useId, useMemo, useState } from "react";
import { useUser } from "@auth0/nextjs-auth0";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { GALLERY_THUMBNAIL_WIDTH } from "@/components/dashboard/cv-gallery/CVGalleryGroup";
import { newCvPath } from "@/components/dashboard/cv-management/cvRoutes";
import TemplatePreview from "@/components/dashboard/templates/gallery/TemplatePreview";
import TemplateSheet from "@/components/dashboard/templates/gallery/TemplateSheet";
import ArrowLink from "@/components/landing/ArrowLink";
import { Marquee, PublicContainer, PublicSection, SectionHead, START_FREE_HREF, START_FREE_LABEL } from "@/components/public";
import EntityCard from "@/components/ui/EntityCard";
import { signUpHref } from "@/lib/jobs/boardUrlState";
import { REDUCED_MOTION } from "@/lib/motion";
import type { TemplateListItem } from "@/types/style.types";
import type { PublicTemplate, PublicTemplates } from "./types";

/** Seconds the loop takes per card: 12 cards take about 70 s, and the speed stays as the catalogue grows. */
const SECONDS_PER_CARD = 70 / 12;

/** Where Use this template goes: New CV with that template chosen, through sign-up when the visitor is not signed in. */
export const templateHref = (templateId: string, signedIn: boolean): string => {
  const path = newCvPath(null, null, templateId);
  return signedIn ? path : signUpHref(path);
};

/** The preview's template, in the shape the gallery's preview takes. */
const toListItem = (template: PublicTemplate): TemplateListItem => ({
  id: template.id,
  name: template.name,
  description: template.description ?? undefined,
  styleIds: template.styles,
  styles: template.styles.map((name) => ({ id: name, name })),
  has_photo_spot: template.has_photo_spot,
  is_public: true,
  auth0_user_id: null,
  preview_image_url: null,
  thumbnailUrl: template.card,
  previewPageUrls: template.pages,
  check: null,
  created_at: "",
  updated_at: "",
});

/** One template: the gallery's card in a compact size, with the same soft button as a job card's Tailor CV. */
function StripCard({ template, href, onPreview }: { template: PublicTemplate; href: string; onPreview: () => void }) {
  return (
    <Box sx={{ width: 244, flex: "none", display: "flex", "& > article": { flex: 1 } }}>
      <EntityCard
        title={template.name}
        onOpen={onPreview}
        thumbnail={
          <Box
            sx={(theme) => ({
              width: GALLERY_THUMBNAIL_WIDTH,
              flex: "none",
              boxShadow: theme.tokens.shadow.md,
              pointerEvents: "none",
            })}
          >
            <TemplateSheet src={template.card} />
          </Box>
        }
        meta={
          <Button
            href={href}
            size="small"
            fullWidth
            sx={(theme) => ({
              color: "primary.text",
              bgcolor: "primary.soft",
              border: `1px solid ${theme.palette.primary.line}`,
              "&:hover": { bgcolor: "primary.soft", borderColor: "primary.main" },
            })}
          >
            Use this template
          </Button>
        }
      />
    </Box>
  );
}

export interface TemplatesStripProps {
  templates: PublicTemplates;
}

/**
 * The templates band of the features page, on the job board band's pattern
 * (`JobsStrip`): how many templates there are, a link onward, and a marquee
 * of cards that pauses on hover and focus and with its Pause button. A card
 * opens the gallery's preview, which steps through the same cards. Use this
 * template goes to New CV with the template chosen, through sign-up when the
 * visitor is not signed in.
 */
export default function TemplatesStrip({ templates }: TemplatesStripProps) {
  const [paused, setPaused] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [index, setIndex] = useState(0);
  const marqueeId = useId();
  const { user } = useUser();
  const signedIn = Boolean(user);
  const items = useMemo(() => templates.data.map(toListItem), [templates.data]);

  return (
    <PublicSection id="templates" alt bleed labelledBy="templates-title">
      <PublicContainer>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
          <SectionHead
            eyebrow="Gallery"
            title={`${templates.total} templates.`}
            titleId="templates-title"
            text="Pick one, then change fonts, colours and spacing, or ask Curri to redesign it."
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
              {paused ? "Play" : "Pause"}
            </Button>
            <ArrowLink href="/templates">See all templates</ArrowLink>
            <ArrowLink href={START_FREE_HREF}>{START_FREE_LABEL}</ArrowLink>
          </Box>
        </Box>
      </PublicContainer>
      <Marquee
        id={marqueeId}
        label="Templates"
        testId="templates-marquee"
        paused={paused}
        duration={templates.data.length * SECONDS_PER_CARD}
      >
        {() =>
          templates.data.map((template, position) => (
            <StripCard
              key={template.id}
              template={template}
              href={templateHref(template.id, signedIn)}
              onPreview={() => {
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
          <Button size="small" variant="contained" href={templateHref(template.id, signedIn)} sx={{ whiteSpace: "nowrap" }}>
            Use this template
          </Button>
        )}
      />
    </PublicSection>
  );
}
