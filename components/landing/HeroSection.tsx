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
          id="hero-heading"
          component="h1"
          variant="h2"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold" }}
        >
          AI-Crafted CVs That Get You Noticed.
        </Typography>
        <Typography
          variant="h5"
          align="center"
          color="text.secondary"
          sx={{ mb: 3 }}
        >
          {`Curri's`} intelligent agents help you build personalized,
          professional resumes tailored to <em>your</em> skills and the jobs{" "}
          <em>you</em> want. Focus on your strengths; {`we'll`} perfect your
          presentation.
        </Typography>
        <Typography
          variant="body1"
          align="center"
          color="text.secondary"
          sx={{ mb: 3 }}
        >
          Explore our{" "}
          <Link href="/features" style={{ color: "inherit", textDecoration: "underline" }}>
            powerful features
          </Link>{" "}
          or check out our{" "}
          <Link href="/pricing" style={{ color: "inherit", textDecoration: "underline" }}>
            transparent pricing
          </Link>
          .
        </Typography>
        {waitlistEnabled && (
          <Typography
            variant="body1"
            align="center"
            color="text.secondary"
            sx={{ mb: 3, fontStyle: "italic" }}
          >
            Curri is currently invite-only. Join our waitlist to get early access!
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
            <Link href="/auth/login?screen_hint=signup&returnTo=/dashboard" passHref>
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
        <Box sx={{ mt: responsive.padding }}>
          <VideoPlayer
            src="/videos/full-workflow/cv-generation-short.mp4"
            poster="/videos/full-workflow/cv-generation-short.jpg"
            preload="metadata"
            maxWidth={900}
          />
        </Box>
      </Container>
    </Box>
  );
};

export default HeroSection;
