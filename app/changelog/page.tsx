"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";

export default function ChangelogPage() {
  const { theme } = useUiStore();

  logger.debug("Changelog page loaded", {
    timestamp: new Date().toISOString(),
    currentTheme: theme,
  });

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
      <Typography
        variant="h2"
        component="h1"
        gutterBottom
        sx={{ fontWeight: "bold" }}
      >
        Changelog
      </Typography>
      <Typography variant="h5" color="text.secondary" paragraph sx={{ mb: 4 }}>
        See {`what's`} new and improved in TalentCV.
      </Typography>

      {/* Placeholder for actual changelog entries */}
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          Version 0.1.0 (Current Development)
        </Typography>
        <ul>
          <li>
            <Typography variant="body1">
              Initial frontend structure setup.
            </Typography>
          </li>
          <li>
            <Typography variant="body1">
              Landing page sections implemented with placeholders.
            </Typography>
          </li>
          <li>
            <Typography variant="body1">
              Basic public pages (Features, Pricing, Roadmap, Changelog)
              created.
            </Typography>
          </li>
          <li>
            <Typography variant="body1">
              Core UI store and logger implemented.
            </Typography>
          </li>
        </ul>
      </Box>

      <Box sx={{ my: 4 }}>
        <Typography variant="body1" sx={{ fontStyle: "italic" }}>
          More updates coming soon!
        </Typography>
      </Box>
    </Container>
  );
}
