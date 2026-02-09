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

const HeroSection = () => {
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
          The first multi-agent CV builder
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
          AI-Crafted CVs That Get You{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            Noticed
          </Box>
          .
        </Typography>
        <Typography
          variant="h5"
          align="center"
          color="text.secondary"
          sx={{ mb: 3, fontSize: { xs: "1.25rem", md: "1.5rem" } }}
        >
          Stop spending hours on CVs. Get a{" "}
          <Box component="span" sx={{ color: "primary.main", fontWeight: 600 }}>
            perfectly tailored resume in minutes
          </Box>
          , not hours.
        </Typography>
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
          maxWidth={1350}
        />
      </Container>
    </Box>
  );
};

export default HeroSection;
