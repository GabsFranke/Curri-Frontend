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
import DownloadIcon from "@mui/icons-material/Download";

interface StepItem {
  icon: React.ElementType;
  title: string;
  description: string;
  videoSrc: string;
  layout: "split" | "centered";
  videoWidth?: number;
}

const steps: StepItem[] = [
  {
    icon: AccountCircleIcon,
    title: "Import or Build Your Profile",
    description:
      "Upload your resume or chat with our AI agent to build your professional profile. Your profile becomes the foundation for unlimited CVs, with AI automatically extracting and structuring your career facts.",
    videoSrc: "/videos/full-workflow/profile-import-montage.mp4",
    layout: "centered",
  },
  {
    icon: AutoAwesomeIcon,
    title: "Generate Job-Specific CVs",
    description:
      "Paste any job description and watch our AI tailor your content to match the role. Get optimized, ATS-friendly CVs in seconds, not hours.",
    videoSrc: "/videos/full-workflow/cv-generation-montage.mp4",
    layout: "centered",
  },
  {
    icon: DownloadIcon,
    title: "Download & Apply",
    description:
      "Download your PDF and stay on top of your job search. Track applications, add notes, and manage your entire job hunt from one dashboard.",
    videoSrc: "/videos/full-workflow/download-and-apply.mp4",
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
                      maxWidth={800} 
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
