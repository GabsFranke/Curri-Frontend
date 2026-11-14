"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import ArrowLink from "@/components/landing/ArrowLink";
import {
  DisplayTitle,
  Eyebrow,
  Lede,
  NARROW,
  NAV_HEIGHT,
  PublicSection,
  startFreeHref,
  WIDE,
  focusRing,
} from "@/components/public";
import { priceLine, startFreeLabel } from "@/components/public";
import type { TourBand, TourBandId, TourContent } from "../types";

export interface FeaturesTourProps {
  content: TourContent;
  /** Each band's product visual. A band without one is left out, and so is its entry in the index. */
  visuals: Partial<Record<TourBandId, ReactNode>>;
}

const HERO_ID = "tour-title";

/** "01" to "06": a band's place in the index. */
const numberOf = (index: number) => String(index + 1).padStart(2, "0");

/** The hero's index: one numbered link per band, as a strip under the call to action. */
function TourIndex({ bands }: { bands: TourBand[] }) {
  const t = useTranslations("pages");
  return (
    <Box component="nav" aria-label={t("features.ui.partsOfCurri")} sx={{ mt: 7, [NARROW]: { mt: 5 } }}>
      <Box
        component="ol"
        sx={{
          m: 0,
          p: 0,
          listStyle: "none",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "0 24px",
          [NARROW]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: "16px" },
        }}
      >
        {bands.map((band, index) => (
          <li key={band.id}>
            <Box
              component="a"
              href={`#${band.id}`}
              sx={(theme) => ({
                display: "flex",
                alignItems: "baseline",
                gap: 1.25,
                py: 1.75,
                borderTop: `1px solid ${theme.palette.divider}`,
                color: "text.primary",
                textDecoration: "none",
                fontWeight: 600,
                transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                "& .number": {
                  fontFamily: theme.tokens.font.mono,
                  fontWeight: 500,
                  color: "primary.text",
                },
                "&:hover": { borderTopColor: theme.palette.primary.main },
                "&:focus-visible": focusRing(theme),
              })}
            >
              <Typography className="number" variant="caption" component="span">
                {numberOf(index)}
              </Typography>
              <Typography variant="body2" component="span" sx={{ fontWeight: "inherit" }}>
                {band.label}
              </Typography>
            </Box>
          </li>
        ))}
      </Box>
    </Box>
  );
}

/** The band's text side: its label, title, text, facts and links. */
function BandText({ band }: { band: TourBand }) {
  const [main, ...others] = band.links;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5, minWidth: 0 }}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <Eyebrow>{band.label}</Eyebrow>
        <DisplayTitle level={2} id={`${band.id}-title`}>
          {band.title}
        </DisplayTitle>
      </Box>
      <Typography variant="body1" component="p" sx={{ color: "text.secondary" }}>
        {band.text}
      </Typography>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gap: 1.25 }}>
        {band.facts.map((fact) => (
          <Typography
            key={fact}
            component="li"
            variant="body2"
            sx={(theme) => ({
              position: "relative",
              pl: 2.25,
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
            {fact}
          </Typography>
        ))}
      </Box>
      {main && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 20px", mt: 0.5 }}>
          <ArrowLink href={main.href}>{main.label}</ArrowLink>
          {others.map((link) => (
            <Box
              key={link.href}
              component={LocaleLink}
              href={link.href}
              sx={(theme) => ({
                py: 1.5,
                color: "text.secondary",
                typography: "body2",
                fontWeight: 500,
                textDecoration: "none",
                borderRadius: `${theme.tokens.radius.sm}px`,
                "&:hover": { color: "text.primary", textDecoration: "underline" },
                "&:focus-visible": focusRing(theme),
              })}
            >
              {link.label}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

/**
 * The features overview as a tour: a hero with a numbered index, then one band
 * per part of Curri that has a visual, its text on one side and the visual on
 * the other, swapping sides band to band (the visual goes under the text on
 * phones). The FAQ and the closing call to action belong to the page.
 */
export default function FeaturesTour({ content, visuals }: FeaturesTourProps) {
  const locale = useLocale();
  const t = useTranslations("pages");
  const tCommon = useTranslations("common");
  const bands = content.bands.filter((band) => visuals[band.id] != null);

  return (
    <>
      <PublicSection labelledBy={HERO_ID} sx={{ pt: 8, [NARROW]: { pt: 5 } }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 3, maxWidth: "52rem" }}>
          <DisplayTitle level={1} id={HERO_ID} eyebrow={content.eyebrow}>
            {content.title}
          </DisplayTitle>
          <Lede>{content.lede}</Lede>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center" }}>
            <Button variant="contained" size="large" href={startFreeHref(locale)} sx={{ height: 48, px: 2.5 }}>
              {startFreeLabel(tCommon, locale)}
            </Button>
            <ArrowLink href="/pricing">{t("features.ui.seePricing")}</ArrowLink>
          </Box>
          <Typography
            variant="caption"
            component="p"
            sx={[{ color: "text.secondary" }, (theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400, lineHeight: 1.5 })]}
          >
            {priceLine(tCommon, locale)}
          </Typography>
        </Box>
        {bands.length > 0 && <TourIndex bands={bands} />}
      </PublicSection>

      {bands.map((band, index) => (
        <PublicSection
          key={band.id}
          id={band.id}
          alt={index % 2 === 0}
          labelledBy={`${band.id}-title`}
          sx={{ scrollMarginTop: `${NAV_HEIGHT}px` }}
        >
          <Box
            sx={{
              display: "grid",
              // The text keeps its side's narrower share; the visual swaps sides on every other band.
              gridTemplateColumns: index % 2 === 0 ? "minmax(0, 0.9fr) minmax(0, 1.1fr)" : "minmax(0, 1.1fr) minmax(0, 0.9fr)",
              gap: 8,
              alignItems: "center",
              [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 4.5 },
            }}
          >
            <BandText band={band} />
            <Box
              sx={(theme) => ({
                minWidth: 0,
                // Every visual in the same frame as the hero widgets: at least 300px tall, the large shadow.
                "& > *": { minHeight: 300, boxShadow: theme.tokens.shadow.lg },
                ...(index % 2 === 1 && { [WIDE]: { order: -1 } }),
              })}
            >
              {visuals[band.id]}
            </Box>
          </Box>
        </PublicSection>
      ))}
    </>
  );
}
