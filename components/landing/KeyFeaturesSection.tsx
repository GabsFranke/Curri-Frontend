"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive } from "@/styles/themeUtils";

// Placeholder icons or illustrative components
import PrecisionManufacturingIcon from "@mui/icons-material/PrecisionManufacturing";
import AllInclusiveIcon from "@mui/icons-material/AllInclusive";
import StyleIcon from "@mui/icons-material/Style";

interface FeatureItem {
  icon: React.ElementType;
  title: string;
  description: string;
  visualPlaceholder: string;
  imageOnLeft?: boolean; // For alternating layout
}

const features: FeatureItem[] = [
  {
    icon: PrecisionManufacturingIcon,
    title: "Craft CVs That Get Seen and Valued",
    description:
      "Our intelligent agents analyze job descriptions and your unique Facts to strategically highlight your most relevant skills and experiences. Create CVs designed to impress recruiters and navigate modern hiring processes effectively.",
    visualPlaceholder:
      "[Placeholder for Video/Detailed GIF: Product-focused animation of smart matching]",
    imageOnLeft: true,
  },
  {
    icon: AllInclusiveIcon,
    title: "Effortless, Job-Specific CVs",
    description:
      "Why build from scratch every time? Once your career Facts are in Curri, generate unique, optimized CVs for different roles in seconds. (Cover letters coming soon!)",
    visualPlaceholder:
      "[Placeholder for GIF/Image: UI showing quick CV variant generation]",
    imageOnLeft: false,
  },
  {
    icon: StyleIcon,
    title: "Look the Part: Professional, Modern, and Effective Designs",
    description:
      "Choose from a library of clean, professional, and ATS-friendly templates. Ensure your CV presents your qualifications with clarity and impact.",
    visualPlaceholder:
      "[Placeholder for Image/Carousel: High-quality mockups of CVs from various templates]",
    imageOnLeft: true,
  },
];

const KeyFeaturesSection = () => {
  const theme = useTheme();

  return (
    <Box sx={{ py: responsive.paddingLarge }}>
      <Container maxWidth="lg">
        <Typography
          component="h2"
          variant="h3"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: responsive.paddingLarge }}
        >
          Unlock Your Career Potential with {`Curri's`} Smart Features
        </Typography>
        {features.map((feature, index) => (
          <Paper
            elevation={2}
            sx={{
              p: responsive.padding,
              mb: 4, // Margin between feature blocks
              ...stylePatterns.card(theme), // Using card style pattern
            }}
            key={index}
          >
            <Grid
              container
              spacing={4}
              alignItems="center"
              direction={feature.imageOnLeft ? "row" : "row-reverse"}
            >
              <Grid size={{ xs: 12, md: 6 }}>
                <Box
                  sx={{
                    height: { xs: 200, sm: 300 }, // Placeholder height
                    bgcolor: "action.hover", // Using theme action.hover instead of grey.300
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 1,
                    width: "100%",
                  }}
                >
                  <Typography variant="caption" color="text.disabled">
                    {feature.visualPlaceholder}
                  </Typography>
                </Box>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Box sx={{ textAlign: { xs: "center", md: "left" } }}>
                  <feature.icon
                    sx={{ fontSize: 30, color: "primary.main", mb: 1 }}
                  />
                  <Typography
                    variant="h5"
                    component="h3"
                    gutterBottom
                    sx={{ fontWeight: "medium" }}
                  >
                    {feature.title}
                  </Typography>
                  <Typography variant="body1" color="text.secondary">
                    {feature.description}
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </Paper>
        ))}
      </Container>
    </Box>
  );
};

export default KeyFeaturesSection;
