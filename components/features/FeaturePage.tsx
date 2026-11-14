"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { localizedUrl } from "@/lib/i18n/seo";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import {
  CtaBand,
  DisplayTitle,
  Lede,
  NARROW,
  PublicSection,
  SectionHead,
  priceLine,
  startFreeHref,
  startFreeLabel,
  focusRing,
} from "@/components/public";
import { BreadcrumbStructuredData } from "@/components/common/BreadcrumbStructuredData";
import { featurePageLinks } from "@/app/[locale]/features/featureContent";
import { FaqSection, OtherFeaturesSection, RelatedReadingSection } from "./sections";
import type { FeatureContent, FeatureDetails, FeatureExample, FeaturePageLink, RelatedPost } from "./types";
import type { PagesTranslator } from "@/app/[locale]/features/featureContent";

export interface FeaturePageProps {
  content: FeatureContent;
  /** The product visual next to the hero copy (below it on phones). */
  visual: ReactNode;
  /** Blog posts on the page's subject; the section is left out when there are none. */
  relatedPosts: RelatedPost[];
  /** A band right after the hero (the templates gallery), drawn on the alternate ground: it takes the first alternation, and the bands after it keep alternating. */
  afterHero?: ReactNode;
}

const ids = {
  hero: "feature-title",
  steps: "feature-steps-title",
  example: "feature-example-title",
  details: "feature-details-title",
  cta: "feature-cta-title",
};

/** `text` with each of `marks` under the highlighter. */
function marked(text: string, marks: string[]): ReactNode[] {
  const found = marks.filter((mark) => mark && text.includes(mark));
  if (found.length === 0) return [text];
  const pattern = new RegExp(`(${found.map((mark) => mark.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
  return text.split(pattern).map((part, index) =>
    found.includes(part) ? (
      <Box
        component="mark"
        key={index}
        sx={(theme) => ({ bgcolor: theme.tokens.paper.mark, color: "inherit", borderRadius: "2px", px: "1px" })}
      >
        {part}
      </Box>
    ) : (
      part
    )
  );
}

/** The example: the input in an app panel, an arrow, and what Curri wrote on CV paper. */
function ExampleVisual({ example }: { example: FeatureExample }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1.2fr)",
        alignItems: "center",
        gap: 2,
        [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
      }}
    >
      <Box
        sx={(theme) => ({
          p: 2.5,
          bgcolor: "background.paper",
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: `${theme.tokens.radius.lg}px`,
          boxShadow: theme.tokens.shadow.md,
        })}
      >
        <Typography
          variant="overline"
          component="p"
          sx={[{
            color: "text.secondary"
          }, (theme) => ({ fontFamily: theme.tokens.font.mono, lineHeight: 1.4, mb: 1.5 })]}>
          {example.input.label}
        </Typography>
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gap: 1 }}>
          {example.input.lines.map((line) => (
            <Typography
              key={line}
              component="li"
              variant="body2"
              sx={(theme) => ({
                position: "relative",
                pl: 2,
                "&::before": {
                  content: '""',
                  position: "absolute",
                  left: 0,
                  top: "0.6em",
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  bgcolor: theme.palette.primary.main,
                },
              })}
            >
              {line}
            </Typography>
          ))}
        </Box>
      </Box>
      <Box
        aria-hidden
        sx={(theme) => ({
          typography: "h5",
          fontFamily: theme.tokens.font.mono,
          color: "primary.text",
          textAlign: "center",
          [NARROW]: { transform: "rotate(90deg)" },
        })}
      >
        →
      </Box>
      <Box
        sx={(theme) => ({
          p: 3,
          bgcolor: theme.tokens.paper.bg,
          color: theme.tokens.paper.ink,
          border: `1px solid ${theme.tokens.paper.line}`,
          borderRadius: `${theme.tokens.radius.sm}px`,
          boxShadow: theme.tokens.shadow.lg,
        })}
      >
        <Typography
          variant="caption"
          component="p"
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: theme.tokens.paper.muted, mb: 1.5 })}
        >
          {example.output.label}
        </Typography>
        <Typography
          variant="caption"
          component="p"
          sx={(theme) => ({
            fontWeight: 600,
            letterSpacing: "0.15em",
            textTransform: "uppercase",
            pb: 0.75,
            mb: 1,
            borderBottom: `1px solid ${theme.tokens.paper.line}`,
          })}
        >
          {example.output.heading}
        </Typography>
        <Typography variant="body1" component="p" sx={{ lineHeight: 1.6 }}>
          {marked(example.output.text, example.output.marks)}
        </Typography>
      </Box>
    </Box>
  );
}

/** Home, then Features (for a page under /features), then the page: the breadcrumb of a feature page for search engines. */
function breadcrumbItems(content: FeatureContent, links: FeaturePageLink[], t: PagesTranslator, locale: string) {
  const { path } = content.seo;
  const name = links.find((page) => page.href === path)?.title ?? content.seo.title;
  return [
    { name: t("features.ui.home"), url: localizedUrl(locale, "/") },
    ...(path.startsWith("/features/") ? [{ name: t("features.ui.features"), url: localizedUrl(locale, "/features") }] : []),
    { name, url: localizedUrl(locale, path) },
  ];
}

/** The longer read: each section's h3 and paragraphs in one left-aligned column of readable line length. */
function DetailsSection({ details, alt }: { details: FeatureDetails; alt: boolean }) {
  const t = useTranslations("pages");
  return (
    <PublicSection labelledBy={ids.details} alt={alt}>
      <SectionHead eyebrow={t("features.ui.inDetail")} title={details.title} titleId={ids.details} />
      <Box sx={{ display: "flex", flexDirection: "column", gap: 5, maxWidth: "72ch" }}>
        {details.sections.map((section) => (
          <Box key={section.title} sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Typography variant="h3" component="h3">
              {section.title}
            </Typography>
            {section.paragraphs.map((paragraph) => (
              <Typography key={paragraph} variant="body1" component="p">
                {paragraph}
              </Typography>
            ))}
          </Box>
        ))}
      </Box>
    </PublicSection>
  );
}

/**
 * The one template of the feature pages: hero with a product visual, three
 * steps, one concrete example, the longer read when the page has one, related
 * blog posts, the FAQ (with its structured data), links to the other feature
 * pages, the closing call to action and the page's breadcrumb data.
 */
export default function FeaturePage({ content, visual, relatedPosts, afterHero }: FeaturePageProps) {
  const locale = useLocale();
  const t = useTranslations("pages");
  const tCommon = useTranslations("common");
  const startFree = startFreeLabel(tCommon, locale);
  const price = priceLine(tCommon, locale);
  const links = featurePageLinks(t);
  // Bands after the hero alternate grounds, whichever optional ones are shown.
  let band = 0;
  const nextAlt = () => band++ % 2 === 0;
  // The slot's band draws itself on the alternate ground, so it takes the first turn.
  if (afterHero) nextAlt();

  return (
    <>
      <PublicSection labelledBy={ids.hero} sx={{ pt: 8, [NARROW]: { pt: 5 } }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 0.95fr) minmax(0, 1.1fr)",
            gap: 5,
            alignItems: "center",
            [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 4.5 },
          }}
        >
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            <DisplayTitle level={1} id={ids.hero} eyebrow={content.eyebrow}>
              {content.title}
            </DisplayTitle>
            <Lede>{content.lede}</Lede>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center" }}>
              <Button variant="contained" size="large" href={startFreeHref(locale)} sx={{ height: 48, px: 2.5 }}>
                {startFree}
              </Button>
              <Box
                component={Link}
                href={content.secondary.href}
                sx={(theme) => ({
                  display: "inline-flex",
                  gap: 0.75,
                  py: 1.5,
                  px: 0.5,
                  fontWeight: 600,
                  color: "text.primary",
                  textDecoration: "none",
                  borderRadius: `${theme.tokens.radius.sm}px`,
                  "& > span": {
                    color: "primary.text",
                    transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
                  },
                  "&:hover > span": { transform: "translateX(3px)" },
                  "&:focus-visible": focusRing(theme),
                })}
              >
                {content.secondary.label}
                <span aria-hidden>→</span>
              </Box>
            </Box>
            <Typography
              variant="caption"
              component="p"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400, lineHeight: 1.5 })]}>
              {price}
            </Typography>
          </Box>
          {/* Every hero visual (a step widget or the templates visual) in the same frame: at least 300px, the large shadow. */}
          <Box sx={(theme) => ({ minWidth: 0, "& > *": { minHeight: 300, boxShadow: theme.tokens.shadow.lg } })}>{visual}</Box>
        </Box>
      </PublicSection>

      {afterHero}

      <PublicSection labelledBy={ids.steps} alt={nextAlt()}>
        <SectionHead eyebrow={t("features.ui.howItWorks")} title={content.stepsTitle} titleId={ids.steps} />
        <Box
          component="ol"
          sx={{
            m: 0,
            p: 0,
            listStyle: "none",
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 3,
            [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
          }}
        >
          {content.steps.map((step, index) => (
            <Box
              component="li"
              key={step.title}
              sx={{ display: "flex", flexDirection: "column", gap: 1.5, minWidth: 0, pt: 2.5, borderTop: 1, borderColor: "divider" }}
            >
              <Typography
                variant="caption"
                component="span"
                sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500, lineHeight: 1, color: "primary.text" })}
              >
                {t("features.ui.step", { number: index + 1 })}
              </Typography>
              <Typography variant="h6" component="h3">
                {step.title}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {step.text}
              </Typography>
            </Box>
          ))}
        </Box>
      </PublicSection>

      <PublicSection labelledBy={ids.example} alt={nextAlt()}>
        <SectionHead
          eyebrow={content.example.eyebrow}
          title={content.example.title}
          titleId={ids.example}
          text={content.example.text}
        />
        <ExampleVisual example={content.example} />
      </PublicSection>

      {content.details && <DetailsSection details={content.details} alt={nextAlt()} />}

      <RelatedReadingSection posts={relatedPosts} alt={relatedPosts.length > 0 && nextAlt()} />

      <FaqSection title={content.faqTitle} faqs={content.faqs} alt={nextAlt()} />

      <OtherFeaturesSection
        pages={links.filter((page) => page.href !== content.seo.path)}
        alt={nextAlt()}
      />

      <CtaBand
        title={content.ctaTitle}
        titleId={ids.cta}
        buttonLabel={startFree}
        micro={price}
      />

      <BreadcrumbStructuredData items={breadcrumbItems(content, links, t, locale)} />
    </>
  );
}
