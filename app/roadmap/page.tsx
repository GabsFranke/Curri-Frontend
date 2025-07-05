"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";

export default function RoadmapPage() {
  const { theme } = useUiStore();

  logger.debug("Roadmap page loaded", {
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
        Our Roadmap
      </Typography>
      <Typography variant="h5" color="text.secondary" paragraph sx={{ mb: 4 }}>
        Exciting things are planned for TalentCV! {`Here's`} a glimpse of what{" "}
        {`we're`}
        working on.
      </Typography>

      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          Q3 2025
        </Typography>
        <ul>
          <li>
            <Typography variant="body1">
              Advanced AI-Powered Cover Letter Generation
            </Typography>
          </li>
          <li>
            <Typography variant="body1">
              Expanded Template Library with Industry-Specific Designs
            </Typography>
          </li>
          <li>
            <Typography variant="body1">
              Enhanced Profile Analytics & Insights
            </Typography>
          </li>
        </ul>
      </Box>

      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          Q4 2025
        </Typography>
        <ul>
          <li>
            <Typography variant="body1">
              Integration with Job Boards for Easy Application
            </Typography>
          </li>
          <li>
            <Typography variant="body1">
              B2B Talent Board - Initial Beta Launch
            </Typography>
          </li>
          <li>
            <Typography variant="body1">Community Forum for Users</Typography>
          </li>
        </ul>
      </Box>

      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          Future Ideas
        </Typography>
        <ul>
          <li>
            <Typography variant="body1">Interview Preparation Tools</Typography>
          </li>
          <li>
            <Typography variant="body1">
              Skill Gap Analysis & Learning Recommendations
            </Typography>
          </li>
          <li>
            <Typography variant="body1">Multi-language Support</Typography>
          </li>
        </ul>
      </Box>
      <Typography variant="body1" sx={{ mt: 4 }}>
        This roadmap is subject to change as we adapt to user feedback and
        market needs. Stay tuned for updates!
      </Typography>
    </Container>
  );
}
