"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import { useTheme } from "@mui/material/styles";
import { getColorWithOpacity } from "@/styles/themeUtils";
import { useHydrated } from "@/hooks/useHydrated";

const Footer = () => {
  const theme = useTheme();
  // A static page was built in a year the browser's clock may have left.
  const year = useHydrated() ? ` ${new Date().getFullYear()}` : "";

  const footerCategories = [
    {
      title: "Product",
      links: [
        { label: "Job Board", href: "/jobs" },
        { label: "Features", href: "/features" },
        { label: "Pricing", href: "/pricing" },
        { label: "Resume Builder", href: "/features/resume-builder" },
        { label: "ATS Optimization", href: "/features/ats-optimization" },
      ],
    },
    {
      title: "Resources",
      links: [
        { label: "Blog", href: "/blog" },
        { label: "Professional Templates", href: "/features/professional-templates" },
        { label: "Career Coach", href: "/features/career-coaching" },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Terms of Service", href: "/terms" },
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Refund Policy", href: "/refund" },
      ],
    },
    {
      title: "Support",
      links: [
        { label: "Contact Us", href: "mailto:contact@curri-ai.com" },
      ],
    },
  ];

  return (
    <Box
      component="footer"
      sx={{
        py: 6,
        px: 2,
        mt: "auto",
        backgroundColor:
          theme.palette.mode === "light"
            ? getColorWithOpacity(theme, "background.alternate", 0.8)
            : getColorWithOpacity(theme, "background.paper", 0.9),
      }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          {footerCategories.map((category) => (
            <Grid size={{ xs: 6, sm: 3 }} key={category.title}>
              <Typography
                variant="subtitle2"
                color="text.primary"
                gutterBottom
                sx={{ fontWeight: 600, mb: 2 }}
              >
                {category.title}
              </Typography>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                {category.links.map((link) => (
                  <Link
                    key={link.label}
                    href={link.href}
                    color="text.secondary"
                    underline="hover"
                    sx={{
                      fontSize: "0.875rem",
                      "&:hover": {
                        color: "primary.main",
                      },
                    }}
                  >
                    {link.label}
                  </Link>
                ))}
              </Box>
            </Grid>
          ))}
        </Grid>
        <Box
          sx={{
            mt: 6,
            pt: 3,
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          <Typography 
            variant="body2" 
            color="text.secondary" 
            align="center"
            sx={{ mb: 1, fontStyle: "italic" }}
          >
            Made with ❤️ by job seekers, for job seekers
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center">
            {`©${year} Curri. All rights reserved.`}
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;
