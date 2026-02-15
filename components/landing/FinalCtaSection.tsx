"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Button from "@mui/material/Button";
import Link from "next/link";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive } from "@/styles/themeUtils";

const FinalCtaSection = () => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        py: responsive.paddingLarge,
        bgcolor: "primary.main",
        color: "primary.contrastText",
      }}
    >
      <Container maxWidth="md" sx={{ textAlign: "center" }}>
        <Typography
          component="h2"
          variant="h3"
          gutterBottom
          sx={{ fontWeight: "bold", mb: 2 }}
        >
          Ready to Create Your Tailored Resume?
        </Typography>
        <Typography variant="h6" sx={{ mb: 4 }}>
          We believe in your potential. Let our resume generator help you present it perfectly.
          Get started today and take the first step towards your next great opportunity.
        </Typography>
        <Link href="/auth/login?screen_hint=signup&returnTo=/dashboard" passHref>
          <Button
            variant="contained"
            size="large"
            sx={{
              ...stylePatterns.card(theme),
              bgcolor: "background.paper",
              color: "primary.contrastText",
              "&:hover": {
                bgcolor: "action.hover",
              },
            }}
          >
            Get Started
          </Button>
        </Link>
      </Container>
    </Box>
  );
};

export default FinalCtaSection;
