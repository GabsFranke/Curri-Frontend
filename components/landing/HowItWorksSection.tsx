"use client";

import React, { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import { responsive } from "@/styles/themeUtils";
import VideoPlayer from "@/components/common/VideoPlayer";
import { getPosterPath } from "@/lib/video-utils";

// Icons
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";

interface StepItem {
  icon: React.ElementType;
  title: string;
  description: string;
  videoSrc: string;
  layout: "split" | "centered";
  videoWidth?: number;
  maxHeight?: number; // Add option to constrain height
}

const steps: StepItem[] = [
  {
    icon: AccountCircleIcon,
    title: "Import Your Experience in Seconds",
    description:
      "Upload your resume (PDF/Word) or paste from LinkedIn. Our AI extracts your work history, skills, and achievements, then enhances them using proven frameworks. 2-3 minutes, done.",
    videoSrc: "/videos/full-workflow/profile-import-montage.mp4",
    layout: "centered",
  },
  {
    icon: AutoAwesomeIcon,
    title: "Generate Job-Winning CVs Instantly",
    description:
      "Paste any job description. Our ATS resume builder analyzes requirements, extracts keywords, and tailors your CV to maximize ATS scores and recruiter appeal. Each CV is customized for the specific role.",
    videoSrc: "/videos/full-workflow/cv-generation-montage.mp4",
    layout: "centered",
  },
];

const HowItWorksSection = () => {
  const [visibleSteps, setVisibleSteps] = useState<boolean[]>(
    new Array(steps.length).fill(false)
  );
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const observers = stepRefs.current.map((ref, index) => {
      if (!ref) return null;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setVisibleSteps((prev) => {
                const newState = [...prev];
                newState[index] = true;
                return newState;
              });
            }
          });
        },
        { threshold: 0.2 }
      );

      observer.observe(ref);
      return observer;
    });

    return () => {
      observers.forEach((observer) => observer?.disconnect());
    };
  }, []);

  return (
    <Box
      id="how-it-works"
      sx={{
        py: responsive.paddingLarge,
        bgcolor: "background.alternate",
      }}
    >
      <Container maxWidth="lg">
        <Typography
          component="h2"
          variant="h3"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: 2, fontSize: { xs: "2rem", md: "2.75rem" } }}
        >
          From Profile to Perfect CV with Our{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            Resume Generator
          </Box>
        </Typography>
        <Typography
          variant="h6"
          align="center"
          color="text.secondary"
          sx={{ mb: responsive.paddingLarge, maxWidth: 700, mx: "auto" }}
        >
          Stop wasting hours tweaking resumes. Our CV builder does the heavy lifting, you just upload and apply.
        </Typography>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {steps.map((step, index) => (
            <Box
              key={index}
              ref={(el: HTMLDivElement | null) => {
                stepRefs.current[index] = el;
              }}
              sx={{
                opacity: visibleSteps[index] ? 1 : 0,
                transform: visibleSteps[index]
                  ? "translateY(0)"
                  : "translateY(30px)",
                transition: "all 0.6s ease-out",
                transitionDelay: `${index * 0.2}s`,
              }}
            >
              {step.layout === "split" ? (
                // Split layout for chat videos
                <Box
                  sx={{
                    display: "flex",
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
                        gap: 1,
                        mb: 2,
                        color: "primary.main",
                      }}
                    >
                      <step.icon sx={{ fontSize: 32 }} />
                      <Typography
                        variant="h5"
                        component="h3"
                        sx={{ fontWeight: "medium" }}
                      >
                        {step.title}
                      </Typography>
                    </Box>
                    <Typography variant="body1" color="text.secondary">
                      {step.description}
                    </Typography>
                  </Box>

                  {/* Video */}
                  <Box
                    sx={{
                      width: { xs: "100%", md: step.videoWidth },
                      flexShrink: 0,
                    }}
                  >
                    <VideoPlayer src={step.videoSrc} />
                  </Box>
                </Box>
              ) : (
                // Centered layout for non-chat videos
                <Box sx={{ textAlign: "center" }}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 1,
                      mb: 2,
                      color: "primary.main",
                    }}
                  >
                    <step.icon sx={{ fontSize: 32 }} />
                    <Typography
                      variant="h5"
                      component="h3"
                      sx={{ fontWeight: "medium" }}
                    >
                      {step.title}
                    </Typography>
                  </Box>
                  <Typography
                    variant="body1"
                    color="text.secondary"
                    sx={{ mb: 3, maxWidth: 800, mx: "auto" }}
                  >
                    {step.description}
                  </Typography>
                  {step.videoSrc ? (
                    <VideoPlayer 
                      src={step.videoSrc} 
                      poster={getPosterPath(step.videoSrc)}
                      preload="none"
                      maxWidth={1150}
                      sx={step.maxHeight ? { maxHeight: step.maxHeight, objectFit: "contain" } : undefined}
                    />
                  ) : (
                    <Box
                      sx={{
                        maxWidth: 800,
                        mx: "auto",
                        height: { xs: 300, sm: 400 },
                        bgcolor: "action.hover",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 2,
                        border: "2px dashed",
                        borderColor: "divider",
                      }}
                    >
                      <Typography variant="body2" color="text.disabled">
                        Video coming soon
                      </Typography>
                    </Box>
                  )}
                </Box>
              )}
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  );
};

export default HowItWorksSection;
