"use client";

import React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Link from "next/link";
import { responsive } from "@/styles/themeUtils";
import { useWaitlistEnabled } from "@/hooks/useWaitlistEnabled";
import VideoPlayer from "@/components/common/VideoPlayer";
import { openJobsText } from "@/components/jobs/BoardStatsLine";
import type { BoardStats } from "@/types/jobs.types";

export interface HeroSectionProps {
  /** The job board's open jobs and companies: a link to `/jobs` when present. */
  boardStats?: BoardStats | null;
}

const HeroSection = ({ boardStats = null }: HeroSectionProps) => {
  const { enabled: waitlistEnabled } = useWaitlistEnabled();

  return (
    <Box
      component="section"
      aria-labelledby="hero-heading"
      sx={{
        bgcolor: "background.paper",
        pt: responsive.paddingLarge,
        pb: responsive.paddingLarge,
        textAlign: "center",
        animation: "fadeIn 0.8s ease-in",
        "@keyframes fadeIn": {
          from: {
            opacity: 0,
          },
          to: {
            opacity: 1,
          },
        },
      }}
    >
      <Container maxWidth="md">
        <Typography
          variant="overline"
          sx={{
            display: "block",
            mb: 1,
            color: "primary.main",
            fontWeight: 600,
            fontSize: "0.75rem",
            letterSpacing: "1px",
          }}
        >
          Powered by advanced multi-agent AI
        </Typography>
        <Typography
          id="hero-heading"
          component="h1"
          variant="h2"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", fontSize: { xs: "2.5rem", md: "3.5rem" } }}
        >
          AI Resume Builder |{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            Job-Winning Resumes
          </Box>{" "}
          in Minutes
        </Typography>
        <Typography
          variant="h5"
          align="center"
          color="text.secondary"
          sx={{ mb: 3, fontSize: { xs: "1.25rem", md: "1.5rem" } }}
        >
          The AI-powered resume builder and CV maker that creates{" "}
          <Box component="span" sx={{ color: "primary.main", fontWeight: 600 }}>
            ATS-friendly, professional resumes
          </Box>
          . Upload your CV, paste a job description, get a perfectly tailored resume. No forms to fill. Just results.
        </Typography>
        {boardStats && (
          <Typography variant="body1" align="center" color="text.secondary" sx={{ mb: 3 }}>
            Browse{" "}
            <Link href="/jobs" style={{ color: "inherit", textDecoration: "underline", fontWeight: 600 }}>
              {openJobsText(boardStats)}
            </Link>{" "}
            on our free job board.
          </Typography>
        )}
        {waitlistEnabled && (
          <Typography
            variant="body1"
            align="center"
            color="text.secondary"
            sx={{ mb: 3, fontStyle: "italic" }}
          >
            Curri is currently invite-only.{" "}
            <Link
              href="#waitlist-section"
              style={{
                color: "inherit",
                textDecoration: "underline",
                fontWeight: 600,
              }}
            >
              Join our waitlist
            </Link>{" "}
            to get early access{" "}
            <Box component="span" sx={{ color: "primary.main", fontWeight: 700 }}>
              + $5 in free credits
            </Box>
            !
          </Typography>
        )}
        {!waitlistEnabled && (
          <Box
            sx={{
              display: "flex",
              gap: 2,
              justifyContent: "center",
              flexWrap: "wrap",
              mb: responsive.padding,
            }}
          >
            <Link
              href="/auth/login?screen_hint=signup&returnTo=/dashboard"
              passHref
            >
              <Button variant="contained" color="primary" size="large">
                Get Started
              </Button>
            </Link>
            <Link href="#how-it-works" passHref>
              <Button variant="text" color="primary" size="large">
                See How It Works
              </Button>
            </Link>
          </Box>
        )}
      </Container>
      <Container sx={{ mt: responsive.padding }}>
        <VideoPlayer
          src="/videos/full-workflow/cv-generation-short.mp4"
          poster="/videos/full-workflow/cv-generation-short.jpg"
          preload="metadata"
          eager
          maxWidth={1350}
        />
      </Container>
    </Box>
  );
};

export default HeroSection;
