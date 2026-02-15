"use client";

import React from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive } from "@/styles/themeUtils";
import { useWaitlistEnabled } from "@/hooks/useWaitlistEnabled";

// Icons
import UploadFileIcon from "@mui/icons-material/UploadFile";
import AnalyticsIcon from "@mui/icons-material/Analytics";
import StyleIcon from "@mui/icons-material/Style";
import PsychologyIcon from "@mui/icons-material/Psychology";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

interface FeaturePage {
  icon: React.ElementType;
  title: string;
  description: string;
  href: string;
}

const featurePages: FeaturePage[] = [
  {
    icon: UploadFileIcon,
    title: "Resume Builder & Profile Creator",
    description:
      "Build your professional profile in minutes with our CV builder. Import your existing resume, create conversationally, or start from scratch with AI assistance.",
    href: "/features/resume-builder",
  },
  {
    icon: AnalyticsIcon,
    title: "ATS Optimization Tools",
    description:
      "Beat applicant tracking systems with AI-powered job analysis, keyword extraction, and content tailoring that gets you past the bots and to human recruiters.",
    href: "/features/ats-optimization",
  },
  {
    icon: StyleIcon,
    title: "Professional Resume Templates",
    description:
      "Choose from ATS-friendly resume templates, customize every detail, or create your own design with AI assistance. Make your resume stand out.",
    href: "/features/professional-templates",
  },
  {
    icon: PsychologyIcon,
    title: "AI Career Coaching",
    description:
      "Get personalized career coaching, profile audits, gap analysis, and interview preparation from an AI career coach that understands your goals.",
    href: "/features/career-coaching",
  },
];

export default function FeaturesPageClient() {
  const theme = useTheme();
  const { enabled: waitlistEnabled } = useWaitlistEnabled();

  return (
    <Box sx={{ bgcolor: "background.default" }}>
      {/* Hero Section */}
      <Box
        sx={{
          bgcolor: "background.paper",
          pt: responsive.paddingLarge,
          pb: responsive.padding,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Container maxWidth="md">
          <Typography
            component="h1"
            variant="h2"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", fontSize: { xs: "2.5rem", md: "3.5rem" } }}
          >
            AI Resume Builder Features
          </Typography>
          <Typography
            variant="h5"
            align="center"
            color="text.secondary"
            sx={{ mb: 4, fontSize: { xs: "1.25rem", md: "1.5rem" } }}
          >
            Our CV builder and resume maker give you AI-powered tools to build, optimize, and perfect your resume. From profile creation to ATS optimization.
          </Typography>
        </Container>
      </Box>

      {/* Feature Cards */}
      <Container maxWidth="lg" sx={{ py: responsive.paddingLarge }}>
        <Grid container spacing={4}>
          {featurePages.map((feature, index) => (
            <Grid size={{ xs: 12, md: 6 }} key={index}>
              <Paper
                sx={{
                  p: 4,
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  ...stylePatterns.card(theme),
                  border: `1px solid ${theme.palette.divider}`,
                  transition: "all 0.3s ease",
                  "&:hover": {
                    transform: "translateY(-4px)",
                    boxShadow: theme.shadows[8],
                    borderColor: theme.palette.primary.main,
                  },
                }}
              >
                <Box
                  sx={(theme) => ({
                    color: "primary.main",
                    bgcolor: `${theme.palette.primary.main}1A`,
                    borderRadius: 2,
                    p: 2,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    mb: 3,
                    width: "fit-content",
                    border: "2px solid",
                    borderColor: "primary.main",
                  })}
                >
                  <feature.icon sx={{ fontSize: 40 }} />
                </Box>
                <Typography
                  variant="h4"
                  component="h2"
                  gutterBottom
                  sx={{ fontWeight: "bold", fontSize: { xs: "1.5rem", md: "1.75rem" } }}
                >
                  {feature.title}
                </Typography>
                <Typography
                  variant="body1"
                  color="text.secondary"
                  sx={{ mb: 3, flex: 1, fontSize: "1.125rem", lineHeight: 1.7 }}
                >
                  {feature.description}
                </Typography>
                <Link href={feature.href} passHref style={{ textDecoration: "none" }}>
                  <Button
                    variant="text"
                    color="primary"
                    endIcon={<ArrowForwardIcon />}
                    sx={{ alignSelf: "flex-start" }}
                  >
                    Learn More
                  </Button>
                </Link>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* CTA Section */}
      <Box sx={{ bgcolor: "background.alternate", py: responsive.paddingLarge }}>
        <Container maxWidth="md" sx={{ textAlign: "center" }}>
          <Typography
            variant="h3"
            component="h2"
            gutterBottom
            sx={{ fontWeight: "bold", fontSize: { xs: "2rem", md: "2.5rem" } }}
          >
            Ready to Try Our Resume Builder?
          </Typography>
          {waitlistEnabled ? (
            <>
              <Typography variant="h6" color="text.secondary" sx={{ mb: 4 }}>
                Join our waitlist to get early access to our AI resume builder + $5 in free credits.
              </Typography>
              <Box sx={{ display: "flex", justifyContent: "center", gap: 2, flexWrap: "wrap" }}>
                <Link href="/#waitlist-section" passHref>
                  <Button variant="contained" color="primary" size="large">
                    Join Waitlist
                  </Button>
                </Link>
                <Link href="/pricing" passHref>
                  <Button variant="outlined" color="primary" size="large">
                    View Pricing
                  </Button>
                </Link>
              </Box>
            </>
          ) : (
            <>
              <Typography variant="h6" color="text.secondary" sx={{ mb: 4 }}>
                Join thousands of job seekers who trust Curri to create professional, ATS-optimized resumes.
              </Typography>
              <Box sx={{ display: "flex", justifyContent: "center", gap: 2, flexWrap: "wrap" }}>
                <Link href="/auth/login?screen_hint=signup&returnTo=/dashboard" passHref>
                  <Button variant="contained" color="primary" size="large">
                    Get Started
                  </Button>
                </Link>
                <Link href="/pricing" passHref>
                  <Button variant="outlined" color="primary" size="large">
                    View Pricing
                  </Button>
                </Link>
              </Box>
            </>
          )}
        </Container>
      </Box>
    </Box>
  );
}
