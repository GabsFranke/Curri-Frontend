"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Fade from "@mui/material/Fade";
import { responsive } from "@/styles/themeUtils";
import VideoPlayer from "@/components/common/VideoPlayer";
import { getPosterPath } from "@/lib/video-utils";

// Icons for AI-Powered Features
import PsychologyIcon from "@mui/icons-material/Psychology";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import AnalyticsIcon from "@mui/icons-material/Analytics";
import TuneIcon from "@mui/icons-material/Tune";

// Icons for Editing Tools
import StyleIcon from "@mui/icons-material/Style";
import PaletteIcon from "@mui/icons-material/Palette";
import EditIcon from "@mui/icons-material/Edit";

interface AgenticFeature {
  icon: React.ElementType;
  title: string;
  description: string;
  videoSrc: string;
}

interface EditingFeature {
  icon: React.ElementType;
  title: string;
  description: string;
  videoSrc: string;
}

const agenticFeatures: AgenticFeature[] = [
  {
    icon: PsychologyIcon,
    title: "Smart Fact Extraction",
    description:
      "AI automatically identifies qualities, skills, technologies, achievements, and metrics from your experience. No tedious forms, just natural conversation.",
    videoSrc: "/videos/agentic-features/profile-domain/facts-1.mp4",
  },
  {
    icon: AutoFixHighIcon,
    title: "Intelligent Profile Enhancement",
    description:
      "Transform basic descriptions into compelling professional narratives. AI improves clarity, emphasizes impact, and highlights your value.",
    videoSrc: "/videos/agentic-features/profile-domain/enhanced-content-1.mp4",
  },
  {
    icon: AnalyticsIcon,
    title: "Job Description Analysis",
    description:
      "AI parses job postings to identify key requirements, ATS keywords, and what employers really want. Know exactly what to emphasize.",
    videoSrc: "/videos/agentic-features/application-domain/job-analysis-1.mp4",
  },
  {
    icon: TuneIcon,
    title: "Strategic Content Tailoring",
    description:
      "AI reframes your experiences to match each job, integrates keywords naturally, and quantifies achievements for maximum impact.",
    videoSrc: "/videos/agentic-features/application-domain/tailored-content-1.mp4",
  },
];

const editingFeatures: EditingFeature[] = [
  {
    icon: StyleIcon,
    title: "Professional Templates",
    description:
      "Choose from ATS-friendly templates designed for modern hiring. Each template is optimized for readability and impact.",
    videoSrc: "/videos/non-agentic-features/apply-template.mp4",
  },
  {
    icon: PaletteIcon,
    title: "Visual Style Editor",
    description:
      "Customize colors, fonts, and spacing to match your personal brand. Make your CV uniquely yours while staying professional.",
    videoSrc: "/videos/non-agentic-features/style-editor-template-1.mp4",
  },
  {
    icon: EditIcon,
    title: "Inline Editing",
    description:
      "Fine-tune any section with direct editing. Full control when you need it, AI assistance when you want it.",
    videoSrc: "/videos/non-agentic-features/inline-edit-1.mp4",
  },
];

const KeyFeaturesSection = () => {
  const [selectedTab, setSelectedTab] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setSelectedTab(newValue);
    setProgress(0); // Reset progress when manually changing tabs
  };

  // Auto-slide through tabs with progress tracking
  React.useEffect(() => {
    if (isPaused) return;

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setSelectedTab((current) => (current + 1) % agenticFeatures.length);
          return 0;
        }
        return prev + 1; // Increment by 1% every 100ms = 10 seconds total
      });
    }, 100);

    return () => clearInterval(progressInterval);
  }, [isPaused, selectedTab]);

  const currentFeature = agenticFeatures[selectedTab];

  return (
    <Box sx={{ py: responsive.paddingLarge, bgcolor: "background.default" }}>
      <Container maxWidth="lg">
        {/* Main Section Title */}
        <Typography
          component="h2"
          variant="h3"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: 2 }}
        >
          Powerful Features for Every Step
        </Typography>
        <Typography
          variant="h6"
          align="center"
          color="text.secondary"
          sx={{ mb: responsive.paddingLarge, maxWidth: 800, mx: "auto" }}
        >
          AI agents handle the heavy lifting while you maintain full control
          over your professional presentation
        </Typography>

        {/* AI-Powered Features Subsection with Tabs */}
        <Box sx={{ mb: responsive.paddingLarge }}>
          <Typography
            component="h3"
            variant="h4"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", mb: 4 }}
          >
            AI-Powered Features
          </Typography>

          {/* Tabs */}
          <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 4 }}>
            <Tabs
              value={selectedTab}
              onChange={handleTabChange}
              variant="scrollable"
              scrollButtons="auto"
              TabIndicatorProps={{
                sx: {
                  height: 3,
                  borderRadius: "3px 3px 0 0",
                },
              }}
              sx={{
                "& .MuiTab-root": {
                  minHeight: 64,
                  textTransform: "none",
                  fontSize: "1rem",
                  transition: "all 0.3s ease",
                  "&:hover": {
                    bgcolor: "action.hover",
                  },
                  "&.Mui-selected": {
                    color: "primary.main",
                    fontWeight: 600,
                  },
                },
              }}
            >
              {agenticFeatures.map((feature, index) => (
                <Tab
                  key={index}
                  icon={<feature.icon />}
                  iconPosition="start"
                  label={feature.title}
                />
              ))}
            </Tabs>
          </Box>

          {/* Tab Content */}
          <Box
            sx={{
              p: 4,
              borderRadius: 2,
              bgcolor: "background.paper",
              boxShadow: 2,
              minHeight: 500,
              position: "relative",
            }}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            {agenticFeatures.map((feature, index) => (
              <Fade
                key={index}
                in={selectedTab === index}
                timeout={600}
              >
                <Box
                  sx={{
                    display: selectedTab === index ? "flex" : "none",
                    flexDirection: { xs: "column", md: "row" },
                    gap: 4,
                    alignItems: "center",
                  }}
                >
                  {/* Text content */}
                  <Box sx={{ flex: 1 }}>
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 2,
                        mb: 2,
                      }}
                    >
                      <feature.icon
                        sx={{ fontSize: 48, color: "primary.main" }}
                      />
                      <Typography
                        variant="h4"
                        component="h4"
                        sx={{ fontWeight: "medium" }}
                      >
                        {feature.title}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body1"
                      color="text.secondary"
                      sx={{ fontSize: "1.1rem", lineHeight: 1.7 }}
                    >
                      {feature.description}
                    </Typography>
                  </Box>

                  {/* Video */}
                  <Box
                    sx={{
                      width: { xs: "100%", md: 450 },
                      flexShrink: 0,
                      borderRadius: 2,
                      overflow: "hidden",
                    }}
                  >
                    <VideoPlayer
                      key={feature.videoSrc}
                      src={feature.videoSrc}
                      poster={getPosterPath(feature.videoSrc)}
                      preload="none"
                      containerSx={{
                        borderRadius: 2,
                        boxShadow: 3,
                      }}
                      sx={{
                        borderRadius: 2,
                      }}
                    />
                  </Box>
                </Box>
              </Fade>
            ))}

            {/* Progress indicator - independent bars */}
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                gap: 1,
                mt: 3,
              }}
            >
              {agenticFeatures.map((_, index) => (
                <Box
                  key={index}
                  sx={{
                    width: 40,
                    height: 4,
                    borderRadius: 2,
                    bgcolor: "action.hover",
                    position: "relative",
                    overflow: "hidden",
                    cursor: "pointer",
                    "&:hover": {
                      bgcolor: "action.selected",
                    },
                  }}
                  onClick={() => {
                    setSelectedTab(index);
                    setProgress(0);
                  }}
                >
                  {/* Only show progress for active tab */}
                  {index === selectedTab && (
                    <Box
                      sx={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        height: "100%",
                        width: `${progress}%`,
                        bgcolor: "primary.main",
                        transition: "width 0.1s linear",
                      }}
                    />
                  )}
                </Box>
              ))}
            </Box>
          </Box>
        </Box>

        {/* Editing Tools Subsection */}
        <Box>
          <Typography
            component="h3"
            variant="h4"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", mb: 4 }}
          >
            Powerful Editing Tools
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {editingFeatures.map((feature, index) => (
              <Box
                key={index}
                sx={{
                  p: 4,
                  borderRadius: 2,
                  bgcolor: "background.paper",
                  boxShadow: 2,
                }}
              >
                {/* Icon and Title */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 2,
                    mb: 2,
                  }}
                >
                  <feature.icon
                    sx={{ fontSize: 36, color: "primary.main" }}
                  />
                  <Typography
                    variant="h5"
                    component="h4"
                    sx={{ fontWeight: "medium" }}
                  >
                    {feature.title}
                  </Typography>
                </Box>

                {/* Description */}
                <Typography
                  variant="body1"
                  color="text.secondary"
                  align="center"
                  sx={{ mb: 3, maxWidth: 800, mx: "auto" }}
                >
                  {feature.description}
                </Typography>

                {/* Video */}
                <VideoPlayer 
                  src={feature.videoSrc} 
                  poster={getPosterPath(feature.videoSrc)}
                  preload="none"
                  maxWidth={800} 
                />
              </Box>
            ))}
          </Box>
        </Box>
      </Container>
    </Box>
  );
};

export default KeyFeaturesSection;
