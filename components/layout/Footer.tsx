"use client";

import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { focusRing, LanguageMenu, Logo, NARROW, PublicContainer } from "@/components/public";
import { useHydrated } from "@/hooks/useHydrated";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Jobs", href: "/jobs" },
      { label: "Features", href: "/features" },
      { label: "Resume builder", href: "/features/resume-builder" },
      { label: "ATS optimization", href: "/features/ats-optimization" },
      { label: "Job search", href: "/features/job-search" },
      { label: "Application tracker", href: "/features/application-tracker" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Blog", href: "/blog" },
      { label: "Templates", href: "/templates" },
      { label: "Career coaching", href: "/features/career-coaching" },
      { label: "Contact", href: "mailto:contact@curri-ai.com" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Refunds", href: "/refund" },
    ],
  },
];

/** The public site's footer: the brand, three columns of links and the copyright. */
export default function Footer() {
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
            AI resume builder and free job board.
          </Typography>
          <Typography
            variant="caption"
            component="p"
            sx={[{
              color: "text.secondary"
            }, (theme) => ({ mt: 2, fontFamily: theme.tokens.font.mono, fontWeight: 400 })]}>
            {`©${year} Curri`}
          </Typography>
          <LanguageMenu />
        </Box>
        {COLUMNS.map((column) => (
          <Box key={column.title}>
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
              {column.title}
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
                    {link.label}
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
