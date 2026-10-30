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
    title: "No More Tedious Forms",
    description:
      "Just talk naturally. Our AI extracts your skills, achievements, and experience automatically.",
    videoSrc: "/videos/agentic-features/profile-domain/facts-1.mp4",
  },
  {
    icon: AutoFixHighIcon,
    title: "Make Every Word Count",
    description:
      "Transform simple descriptions into professional content that highlights your impact.",
    videoSrc: "/videos/agentic-features/profile-domain/enhanced-content-1.mp4",
  },
  {
    icon: AnalyticsIcon,
    title: "Know What Recruiters Want",
    description:
      "AI analyzes job postings to identify exactly what to emphasize in your CV.",
    videoSrc: "/videos/agentic-features/application-domain/job-analysis-1.mp4",
  },
  {
    icon: TuneIcon,
    title: "Perfect Match, Every Time",
    description:
      "Your experience, reframed for each job. Keywords integrated naturally, achievements quantified.",
    videoSrc: "/videos/agentic-features/application-domain/tailored-content-1.mp4",
  },
];

const editingFeatures: EditingFeature[] = [
  {
    icon: StyleIcon,
    title: "ATS-Friendly Resume Templates",
    description:
      "Professional resume templates optimized for both applicant tracking systems and human recruiters.",
    videoSrc: "/videos/non-agentic-features/apply-template.mp4",
  },
  {
    icon: PaletteIcon,
    title: "Make It Yours",
    description:
      "Customize colors, fonts, and spacing to match your personal brand while staying professional.",
    videoSrc: "/videos/non-agentic-features/style-editor-template-1.mp4",
  },
  {
    icon: EditIcon,
    title: "Full Control When You Need It",
    description:
      "Edit any section directly. AI handles the heavy lifting, you handle the final touches.",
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
          sx={{ fontWeight: "bold", mb: 2, fontSize: { xs: "2rem", md: "2.75rem" } }}
        >
          AI Resume Builder That Actually{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            Understands
          </Box>{" "}
          Your Career
        </Typography>
        <Typography
          variant="h6"
          align="center"
          color="text.secondary"
          sx={{ mb: responsive.paddingLarge, maxWidth: 700, mx: "auto" }}
        >
          Our resume generator uses advanced agents to analyze jobs, optimize your resume for ATS, 
          enhance your achievements, and create tailored resumes that get you interviews.
        </Typography>

        {/* AI-Powered Features Subsection with Tabs */}
        <Box sx={{ mb: responsive.paddingLarge }}>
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
              p: 3,
              borderRadius: 2,
              bgcolor: "background.paper",
              boxShadow: 2,
              minHeight: 380,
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
                    gap: 3,
                    alignItems: "center",
                  }}
                >
                  {/* Text content */}
                  <Box sx={{ flex: 1 }}>
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1.5,
                        mb: 2,
                      }}
                    >
                      <feature.icon
                        sx={{ fontSize: 48, color: "primary.main" }}
                      />
                      <Typography
                        variant="h4"
                        component="h4"
                        sx={{ fontWeight: "bold", fontSize: { xs: "1.5rem", md: "1.75rem" } }}
                      >
                        {feature.title}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body1"
                      color="text.secondary"
                      sx={{ fontSize: { xs: "1.125rem", md: "1.25rem" }, lineHeight: 1.6 }}
                    >
                      {feature.description}
                    </Typography>
                  </Box>

                  {/* Video */}
                  <Box
                    sx={{
                      width: { xs: "100%", md: 380 },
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
            sx={{ fontWeight: "bold", mb: 4, fontSize: { xs: "1.75rem", md: "2.25rem" } }}
          >
            You Stay in{" "}
            <Box component="span" sx={{ color: "primary.main" }}>
              Control
            </Box>{" "}
            of Your CV Builder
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
                    sx={{ fontSize: 44, color: "primary.main" }}
                  />
                  <Typography
                    variant="h4"
                    component="h4"
                    sx={{ fontWeight: "bold", fontSize: { xs: "1.5rem", md: "1.75rem" } }}
                  >
                    {feature.title}
                  </Typography>
                </Box>

                {/* Description */}
                <Typography
                  variant="body1"
                  color="text.secondary"
                  align="center"
                  sx={{ mb: 3, maxWidth: 800, mx: "auto", fontSize: { xs: "1.125rem", md: "1.25rem" } }}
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
