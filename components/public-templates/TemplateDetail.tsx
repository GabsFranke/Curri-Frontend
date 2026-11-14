"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import ArrowLink from "@/components/landing/ArrowLink";
import { DisplayTitle, NARROW, NAV_HEIGHT, PublicSection, WIDE, priceLine, focusRing } from "@/components/public";
import type { PublicTemplate } from "@/components/features/types";
import PaperImage from "./PaperImage";
import PublicTemplateCard from "./PublicTemplateCard";
import UseTemplateButton from "./UseTemplateButton";


export interface TemplateDetailProps {
  template: PublicTemplate;
  /** Other templates to show under the page; the section is left out when empty. */
  more: PublicTemplate[];
  /** The heading over `more`. */
  moreTitle: string;
}

const linkSx = (theme: Theme) => ({
  color: "text.primary",
  textDecorationColor: theme.palette.divider,
  textUnderlineOffset: "3px",
  borderRadius: `${theme.tokens.radius.sm}px`,
  "&:hover": { color: "primary.text" },
  "&:focus-visible": focusRing(theme),
});

/** One line of the facts list: a mono label and its value. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ display: "flex", gap: 2, py: 1.25, borderTop: 1, borderColor: "divider" }}>
      <Typography
        variant="caption"
        component="dt"
        sx={(theme) => ({ width: 96, flex: "none", fontFamily: theme.tokens.font.mono, color: "text.secondary", pt: "2px" })}
      >
        {label}
      </Typography>
      <Typography variant="body2" component="dd" sx={{ m: 0, minWidth: 0 }}>
        {children}
      </Typography>
    </Box>
  );
}

/**
 * One template's page: its first two pages large on CV paper beside a panel
 * (title, description, facts, Use this template) that stays in view under the
 * navbar, then other templates. The facts come from the template's data only.
 */
export default function TemplateDetail({ template, more, moreTitle }: TemplateDetailProps) {
  const t = useTranslations("pages");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { name } = template;
  // The card stands in for a page that is not generated yet.
  const pages = template.pages.length > 0 ? template.pages.slice(0, 2) : [template.card];
  const threeD = template.styles.includes("3D");
  const ats = template.styles.includes("ATS");

  return (
    <>
      <PublicSection sx={{ pt: 4, pb: 8, [NARROW]: { pt: 3, pb: 6 } }}>
        <Box component="nav" aria-label={t("publicTemplates.detail.breadcrumb")} sx={{ mb: 3 }}>
          <Box
            component="ol"
            sx={{ display: "flex", flexWrap: "wrap", gap: 1, m: 0, p: 0, listStyle: "none", typography: "body2", color: "text.secondary" }}
          >
            <li>
              <Box component={LocaleLink} href="/" sx={linkSx}>
                {t("publicTemplates.detail.home")}
              </Box>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Box component={LocaleLink} href="/templates" sx={linkSx}>
                {t("publicTemplates.detail.templates")}
              </Box>
            </li>
            <li aria-hidden>/</li>
            <Box component="li" aria-current="page" sx={{ color: "text.primary" }}>
              {name}
            </Box>
          </Box>
        </Box>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)",
            gap: 5,
            alignItems: "start",
            [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 4 },
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 2.5,
              [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
              // A single page keeps the width of one of two.
              ...(pages.length === 1 && { "& > *": { gridColumn: "1" } }),
            }}
          >
            {pages.map((src, index) => (
              <PaperImage
                key={src}
                src={src}
                alt={t("publicTemplates.detail.pageAlt", { name, number: index + 1 })}
                eager={index === 0}
                sx={(theme) => ({
                  border: `1px solid ${theme.tokens.paper.line}`,
                  borderRadius: `${theme.tokens.radius.sm}px`,
                  boxShadow: theme.tokens.shadow.lg,
                })}
              />
            ))}
          </Box>
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: 3,
              minWidth: 0,
              // Under the sticky navbar and its border, with 24px of air.
              [WIDE]: { position: "sticky", top: NAV_HEIGHT + 1 + 24 },
            }}
          >
            <DisplayTitle level={1} sx={(theme) => ({ fontSize: theme.tokens.publicType.section })}>
              {t("publicTemplates.detail.title", { name })}
            </DisplayTitle>
            {template.description && (
              <Typography variant="body1" sx={{ color: "text.secondary" }}>
                {template.description}
              </Typography>
            )}
            <Box component="dl" sx={{ m: 0, borderBottom: 1, borderColor: "divider" }}>
              {template.styles.length > 0 && (
                <Fact label={t("publicTemplates.detail.styles")}>{template.styles.join(", ")}</Fact>
              )}
              <Fact label={t("publicTemplates.detail.photoSpot")}>{template.has_photo_spot ? t("publicTemplates.detail.yes") : t("publicTemplates.detail.no")}</Fact>
              {threeD && <Fact label={t("publicTemplates.detail.threeD")}>{t("publicTemplates.detail.threeDText")}</Fact>}
              {ats && <Fact label={t("publicTemplates.detail.ats")}>{t("publicTemplates.detail.atsText")}</Fact>}
            </Box>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, alignItems: "flex-start" }}>
              <UseTemplateButton templateId={template.id} />
              <Typography
                variant="caption"
                component="p"
                sx={(theme) => ({ m: 0, fontFamily: theme.tokens.font.mono, fontWeight: 400, lineHeight: 1.5, color: "text.secondary" })}
              >
                {priceLine(tCommon, locale)}
              </Typography>
            </Box>
          </Box>
        </Box>
      </PublicSection>

      <PublicSection alt labelledBy={more.length > 0 ? "more-templates-title" : undefined}>
        {more.length > 0 && (
          <>
            <DisplayTitle level={2} id="more-templates-title" sx={{ mb: 4 }}>
              {moreTitle}
            </DisplayTitle>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(264px, 1fr))",
                gap: 2,
                mb: 3,
              }}
            >
              {more.map((other) => (
                <PublicTemplateCard key={other.id} template={other} />
              ))}
            </Box>
          </>
        )}
        <ArrowLink href="/templates">{t("publicTemplates.detail.allTemplates")}</ArrowLink>
      </PublicSection>
    </>
  );
}
