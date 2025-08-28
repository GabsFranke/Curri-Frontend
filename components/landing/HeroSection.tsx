"use client";

import React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Link from "next/link"; // Using next/link for client-side navigation
import { useTheme } from "@mui/material/styles";
import { responsive } from "@/styles/themeUtils";

const HeroSection = () => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        bgcolor: "background.paper",
        pt: responsive.paddingLarge,
        pb: responsive.paddingLarge,
        textAlign: "center",
      }}
    >
      <Container maxWidth="md">
        <Typography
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
          paragraph
        >
          {`Curri's`} intelligent agents help you build personalized,
          professional resumes tailored to <em>your</em> skills and the jobs{" "}
          <em>you</em> want. Focus on your strengths; {`we'll`} perfect your
          presentation.
        </Typography>
        <Box sx={{ display: "flex", gap: 1, justifyContent: "center", flexWrap: "wrap"}}>
          <Link href="/auth/login?returnTo=/dashboard" passHref>
            <Button
              variant="contained"
              color="primary"
              size="large"
            >
              Get Started
            </Button>
          </Link>
          <Link href="#how-it-works" passHref>
            {" "}
            {/* Placeholder link, actual scroll logic might be needed */}
            <Button variant="outlined" color="primary" size="large">
              See How It Works
            </Button>
          </Link>
        </Box>
        <Box
          sx={{
            mt: responsive.padding,
            height: { xs: 200, sm: 300, md: 400 }, // Placeholder height
            bgcolor: "action.hover", // Using theme action hover instead of grey.300
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 1,
          }}
        >
          <Typography variant="caption" color="text.secondary">
            [Placeholder for video/dynamic GIF: Showcasing Curri in action]
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default HeroSection;
