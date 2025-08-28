"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper"; // Using Paper for step cards for elevation
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive } from "@/styles/themeUtils";

// Placeholder icons - replace with actual icons or MUI icons
import FactCheckIcon from "@mui/icons-material/FactCheck"; // Example MUI Icon
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome"; // Example MUI Icon
import PaletteIcon from "@mui/icons-material/Palette"; // Example MUI Icon
import DownloadIcon from "@mui/icons-material/Download"; // Example MUI Icon

interface StepItem {
  icon: React.ElementType;
  title: string;
  description: string;
  visualPlaceholder: string;
}

const steps: StepItem[] = [
  {
    icon: FactCheckIcon,
    title: "Gather Your Career Facts (with your Profiling Agent)",
    description:
      "Easily share the Facts about your career – experiences, skills, achievements. Our Professional Profiling Agent helps you organize this information through intuitive inputs or a guided conversation.",
    visualPlaceholder:
      "[Placeholder for GIF/Image: Mockup of data entry/agent chat]",
  },
  {
    icon: AutoAwesomeIcon,
    title: "AI-Powered Tailoring & Optimization (with your Content Agent)",
    description:
      "For each job, our Content Optimization Agent analyzes the description and your Facts, then crafts impactful, relevant content. This helps your CV resonate with recruiters and effectively highlight your qualifications, increasing your chances of landing an interview.",
    visualPlaceholder:
      "[Placeholder for GIF/Image: Before/After text optimization]",
  },
  {
    icon: PaletteIcon,
    title: "Select Your Professional Style (Template Selection)",
    description:
      "Choose from a range of professional, modern, and ATS-friendly templates. Present your qualifications with a polished look that matches your industry and personal brand.",
    visualPlaceholder: "[Placeholder for GIF/Image: Carousel of CV templates]",
  },
  {
    icon: DownloadIcon,
    title: "Generate & Download Your Tailored CV",
    description:
      "Preview your AI-crafted CV, make final tweaks if needed, and download a high-quality PDF. Ready to apply in minutes!",
    visualPlaceholder: "[Placeholder for Image: Polished PDF CV]",
  },
];

const HowItWorksSection = () => {
  const theme = useTheme();

  return (
    <Box
      id="how-it-works" // For internal navigation
      sx={{
        py: responsive.paddingLarge,
        bgcolor: "background.alternate", // Using theme background.alternate instead of undefined alternate.main
      }}
    >
      <Container maxWidth="lg">
        <Typography
          component="h2"
          variant="h3"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: 2 }}
        >
          Your Personal AI Team for CV Perfection
        </Typography>
        <Typography
          variant="h6"
          align="center"
          color="text.secondary"
          paragraph
          sx={{ mb: responsive.paddingLarge }}
        >
          Building a standout CV can be complex. Curri simplifies it. Quickly
          provide the key <strong>Facts</strong> about your career to our
          friendly AI agents – this becomes your foundation for countless
          perfectly tailored CVs, generated in moments.
        </Typography>
        <Grid container spacing={4}>
          {steps.map((step, index) => (
            <Grid size={{ xs: 12, sm: 6, md: 6 }} key={index}>
              <Paper
                elevation={3}
                sx={{
                  p: 3,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                  height: "100%", // Ensure cards have same height if desired
                  ...stylePatterns.card(theme), // Using card style pattern
                }}
              >
                <Box sx={{ mb: 2, color: "primary.main" }}>
                  <step.icon sx={{ fontSize: 40 }} />
                </Box>
                <Typography
                  variant="h6"
                  component="h3"
                  gutterBottom
                  sx={{ fontWeight: "medium" }}
                >
                  {step.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" paragraph>
                  {step.description}
                </Typography>
                <Box
                  sx={{
                    mt: "auto", // Push placeholder to bottom if cards vary in text length
                    pt: 2,
                    width: "100%",
                    height: 100, // Placeholder height
                    bgcolor: "action.hover", // Using theme action.hover instead of grey.200
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 1,
                  }}
                >
                  <Typography variant="caption" color="text.disabled">
                    {step.visualPlaceholder}
                  </Typography>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  );
};

export default HowItWorksSection;
