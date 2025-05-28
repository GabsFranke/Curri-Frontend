"use client";

import React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Link from "next/link"; // Using next/link for client-side navigation

const HeroSection = () => {
  return (
    <Box
      sx={{
        bgcolor: "background.paper",
        pt: { xs: 6, md: 8 },
        pb: { xs: 6, md: 8 },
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
          {`TalentCV's`} intelligent agents help you build personalized,
          professional resumes tailored to <em>your</em> skills and the jobs{" "}
          <em>you</em> want. Focus on your strengths; {`we'll`} perfect your
          presentation.
        </Typography>
        <Box sx={{ mt: 4 }}>
          <Link href="/auth/login?returnTo=/dashboard" passHref>
            <Button
              variant="contained"
              color="primary"
              size="large"
              sx={{ mr: 2 }}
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
            mt: { xs: 4, md: 6 },
            height: { xs: 200, sm: 300, md: 400 }, // Placeholder height
            bgcolor: "grey.300", // Placeholder background
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 1,
          }}
        >
          <Typography variant="caption" color="text.secondary">
            [Placeholder for video/dynamic GIF: Showcasing TalentCV in action]
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default HeroSection;
