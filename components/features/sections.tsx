"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import { FaqList, NARROW, PublicSection, SectionHead, focusRing } from "@/components/public";
import type { FaqItem } from "@/components/public";
import { FAQStructuredData } from "@/components/common/StructuredData";
import { blogPostPath } from "@/app/[locale]/blog/blogSeo";
import type { FeaturePageLink, RelatedPost } from "./types";

/*
 * The sections the feature pages and the features tour have in common, so the
 * markup, the ids, the link cards and the FAQ's structured data are the same.
 */

const ids = {
  related: "feature-related-title",
  faq: "feature-faq-title",
  other: "feature-other-title",
};

/** A card that links somewhere: a bordered panel that lights its border on hover. */
const linkCardSx = (theme: Theme) => ({
  display: "flex",
  flexDirection: "column" as const,
  gap: 1,
  minWidth: 0,
  p: 3,
  bgcolor: "background.paper",
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: `${theme.tokens.radius.lg}px`,
  color: "text.primary",
  textDecoration: "none",
  transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
  "&:hover": { borderColor: theme.palette.primary.line },
  "&:focus-visible": focusRing(theme),
});

/** "Read the post" with the accent arrow, at the foot of a link card. */
function ArrowLabel({ children }: { children: ReactNode }) {
  return (
    <Typography variant="body2" component="span" sx={{ mt: "auto", pt: 1, fontWeight: 600 }}>
      {children}{" "}
      <Box component="span" aria-hidden sx={{ color: "primary.text" }}>
        →
      </Box>
    </Typography>
  );
}

export interface RelatedReadingSectionProps {
  /** Blog posts on the page's subject; the section is left out when there are none. */
  posts: RelatedPost[];
  /** The alternate ground. */
  alt: boolean;
}

/** The blog posts on the page's subject as link cards. */
export function RelatedReadingSection({ posts, alt }: RelatedReadingSectionProps) {
  const t = useTranslations("pages");
  if (posts.length === 0) return null;
  return (
    <PublicSection labelledBy={ids.related} alt={alt}>
      <SectionHead eyebrow={t("features.ui.fromTheBlog")} title={t("features.ui.relatedReading")} titleId={ids.related} />
      <Box
        component="ul"
        sx={{
          m: 0,
          p: 0,
          listStyle: "none",
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 2,
          [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
        }}
      >
        {posts.map((post) => (
          <Box component="li" key={post.slug} sx={{ display: "flex", minWidth: 0 }}>
            <Box component={LocaleLink} href={blogPostPath(post.slug)} sx={(theme) => ({ ...linkCardSx(theme), flex: 1 })}>
              <Typography variant="h6" component="h3">
                {post.title}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: "text.secondary",
                  display: "-webkit-box",
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {post.excerpt}
              </Typography>
              <ArrowLabel>{t("features.ui.readThePost")}</ArrowLabel>
            </Box>
          </Box>
        ))}
      </Box>
    </PublicSection>
  );
}

export interface OtherFeaturesSectionProps {
  /** The pages to link, in order; the caller leaves out the page it is on. */
  pages: FeaturePageLink[];
  /** The alternate ground. */
  alt: boolean;
}

/** The other feature pages as link cards, three to a row. */
export function OtherFeaturesSection({ pages, alt }: OtherFeaturesSectionProps) {
  const t = useTranslations("pages");
  if (pages.length === 0) return null;
  return (
    <PublicSection labelledBy={ids.other} alt={alt}>
      <SectionHead eyebrow={t("features.ui.moreFromCurri")} title={t("features.ui.otherFeatures")} titleId={ids.other} />
      <Box
        component="ul"
        sx={{
          m: 0,
          p: 0,
          listStyle: "none",
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 2,
          [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
        }}
      >
        {pages.map((page) => (
          <Box component="li" key={page.href} sx={{ display: "flex", minWidth: 0 }}>
            <Box component={LocaleLink} href={page.href} sx={(theme) => ({ ...linkCardSx(theme), flex: 1 })}>
              <Typography variant="h6" component="h3">
                {page.title}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {page.text}
              </Typography>
              <ArrowLabel>{t("features.ui.readMore")}</ArrowLabel>
            </Box>
          </Box>
        ))}
      </Box>
    </PublicSection>
  );
}

export interface FaqSectionProps {
  title: string;
  /** Shown exactly as given, and the same strings go to the structured data. */
  faqs: FaqItem[];
  /** The alternate ground. */
  alt: boolean;
}

/** The FAQ: its title beside the questions, with the FAQ structured data of the same strings. */
export function FaqSection({ title, faqs, alt }: FaqSectionProps) {
  const t = useTranslations("pages");
  return (
    <PublicSection labelledBy={ids.faq} alt={alt}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 0.8fr) minmax(0, 1.2fr)",
          gap: 6,
          [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 },
        }}
      >
        <SectionHead eyebrow={t("features.ui.faq")} title={title} titleId={ids.faq} />
        <FaqList items={faqs} defaultOpen={0} />
      </Box>
      <FAQStructuredData faqs={faqs} />
    </PublicSection>
  );
}
