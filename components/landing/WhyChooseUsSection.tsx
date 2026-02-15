"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive } from "@/styles/themeUtils";

// Placeholder icons - replace with actual icons or MUI icons
import AccessTimeFilledIcon from "@mui/icons-material/AccessTimeFilled";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";

interface BenefitItem {
  icon: React.ElementType;
  title: string;
  description: string;
}

const benefits: BenefitItem[] = [
  {
    icon: AccessTimeFilledIcon,
    title: "Save Time with Our Resume Maker",
    description:
      "Drastically reduce resume writing time. Our AI-powered CV builder handles the heavy lifting of tailoring and formatting, so you can focus on your job search.",
  },
  {
    icon: TrendingUpIcon,
    title: "ATS Optimization Built-In",
    description:
      "Create ATS-friendly resumes optimized for both human recruiters and applicant tracking systems, highlighting your best self for each specific role.",
  },
  {
    icon: LightbulbIcon,
    title: "Ditch the CV Guesswork",
    description:
      "No more wondering what recruiters want or how to beat the bots. Our agents leverage best practices to build your most effective CV.",
  },
  {
    icon: CheckCircleIcon,
    title: "Apply with Confidence",
    description:
      "Submit applications knowing your CV is professional, polished, persuasive, and perfectly tailored.",
  },
];

const WhyChooseUsSection = () => {
  const theme = useTheme();

  return (
    <Box sx={{ py: responsive.paddingLarge, bgcolor: "background.alternate" }}>
      <Container maxWidth="lg">
        <Typography
          component="h2"
          variant="h3"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: responsive.paddingLarge, fontSize: { xs: "2rem", md: "2.75rem" } }}
        >
          Why Choose Our{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            AI Resume Builder
          </Box>
        </Typography>
        <Grid container spacing={4} justifyContent="center">
          {benefits.map((benefit, index) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={index}>
              <Paper
                elevation={0} // Flat design for this section as per some modern styles, or use elevation={2}
                sx={{
                  p: 3,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                  height: "100%",
                  ...stylePatterns.card(theme), // Using card style pattern
                  border: `1px solid ${theme.palette.divider}`, // Optional border
                  borderRadius: 2,
                }}
              >
                <Box sx={{ mb: 2, color: "primary.main" }}>
                  <benefit.icon sx={{ fontSize: 40 }} />
                </Box>
                <Typography
                  variant="h6"
                  component="h3"
                  gutterBottom
                  sx={{ fontWeight: "medium" }}
                >
                  {benefit.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {benefit.description}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  );
};

export default WhyChooseUsSection;
