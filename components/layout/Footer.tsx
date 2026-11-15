"use client";

import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { focusRing, LanguageMenu, Logo, NARROW, PublicContainer } from "@/components/public";
import { useHydrated } from "@/hooks/useHydrated";
import { useTranslations } from "next-intl";

/** The footer's columns: `id` names the column's title and each link's label in messages `common.footer`. */
const COLUMNS = [
  {
    id: "product",
    links: [
      { id: "jobs", href: "/jobs" },
      { id: "features", href: "/features" },
      { id: "resumeBuilder", href: "/features/resume-builder" },
      { id: "atsOptimization", href: "/features/ats-optimization" },
      { id: "jobSearch", href: "/features/job-search" },
      { id: "applicationTracker", href: "/features/application-tracker" },
      { id: "pricing", href: "/pricing" },
    ],
  },
  {
    id: "resources",
    links: [
      { id: "blog", href: "/blog" },
      { id: "templates", href: "/templates" },
      { id: "careerCoaching", href: "/features/career-coaching" },
      { id: "contact", href: "mailto:contact@curri-ai.com" },
    ],
  },
  {
    id: "legal",
    links: [
      { id: "terms", href: "/terms" },
      { id: "privacy", href: "/privacy" },
      { id: "refunds", href: "/refund" },
    ],
  },
] as const;

/** The public site's footer: the brand, three columns of links and the copyright. */
export default function Footer() {
  const t = useTranslations("common");
  // A static page was built in a year the browser's clock may have left.
  const year = useHydrated() ? ` ${new Date().getFullYear()}` : "";

  return (
    <Box component="footer" sx={{ borderTop: 1, borderColor: "divider", pt: 6, pb: 9 }}>
      <PublicContainer
        sx={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.4fr) repeat(3, minmax(0, 1fr))",
          gap: 4,
          [NARROW]: {
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            "& > :first-of-type": { gridColumn: "1 / -1" },
          },
        }}
      >
        <Box>
          <Logo />
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              mt: 1.5,
              maxWidth: "20rem"
            }}>
            {t("footer.tagline")}
          </Typography>
          <Typography
            variant="caption"
            component="p"
            sx={[{
              color: "text.secondary"
            }, (theme) => ({ mt: 2, fontFamily: theme.tokens.font.mono, fontWeight: 400 })]}>
            {t("footer.copyright", { year })}
          </Typography>
          <LanguageMenu />
        </Box>
        {COLUMNS.map((column) => (
          <Box key={column.id}>
            <Typography
              variant="overline"
              component="h2"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({
                display: "block",
                m: 0,
                mb: 1.25,
                fontFamily: theme.tokens.font.mono,
                fontWeight: 500,
                letterSpacing: "0.1em",
                lineHeight: 1,
              })]}>
              {t(`footer.columns.${column.id}`)}
            </Typography>
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 0.5 }}>
              {column.links.map((link) => (
                <li key={link.href}>
                  <Box
                    component={link.href.startsWith("/") ? LocaleLink : "a"}
                    href={link.href}
                    sx={(theme) => ({
                      typography: "body2",
                      display: "inline-block",
                      py: 0.5,
                      color: "text.primary",
                      textDecoration: "none",
                      "&:hover": { color: "primary.text" },
                      "&:focus-visible": focusRing(theme),
                    })}
                  >
                    {t(`footer.links.${link.id}`)}
                  </Box>
                </li>
              ))}
            </Box>
          </Box>
        ))}
      </PublicContainer>
    </Box>
  );
}
