"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link"; // Using MUI Link for consistency
import Container from "@mui/material/Container";
import { useTheme } from "@mui/material/styles";
import { getColorWithOpacity } from "@/styles/themeUtils";

const Footer = () => {
  const theme = useTheme();

  return (
    <Box
      component="footer"
      sx={{
        py: 3,
        px: 2,
        mt: "auto", // Pushes footer to the bottom
        backgroundColor:
          theme.palette.mode === "light"
            ? getColorWithOpacity(theme, "background.alternate", 0.8)
            : getColorWithOpacity(theme, "background.paper", 0.9),
      }}
    >
      <Container maxWidth="lg">
        <Typography variant="body2" color="text.secondary" align="center">
          {"© "}
          {new Date().getFullYear()} Curri. All rights reserved.
        </Typography>
        <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
          <Link href="/features" color="inherit" sx={{ mx: 1 }}>
            Features
          </Link>
          <Link href="/pricing" color="inherit" sx={{ mx: 1 }}>
            Pricing
          </Link>
          <Link href="/terms-of-service" color="inherit" sx={{ mx: 1 }}>
            Terms of Service
          </Link>
          <Link href="/privacy-policy" color="inherit" sx={{ mx: 1 }}>
            Privacy Policy
          </Link>
          {/* Optional: Support Link */}
          <Link
            href="mailto:contact@curri-ai.com"
            color="inherit"
            sx={{ mx: 1 }}
          >
            Contact
          </Link>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;
