"use client";

import React from "react";
import Box from "@mui/material/Box";
import HeroSection from "../components/landing/HeroSection";
import HowItWorksSection from "../components/landing/HowItWorksSection";
import KeyFeaturesSection from "../components/landing/KeyFeaturesSection";
import WhyChooseUsSection from "../components/landing/WhyChooseUsSection";
import PricingTeaserSection from "../components/landing/PricingTeaserSection";
import WaitlistSection from "../components/landing/WaitlistSection";
import FinalCtaSection from "../components/landing/FinalCtaSection";
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";
import { useWaitlistEnabled } from "@/hooks/useWaitlistEnabled";

export default function HomePage() {
  const { theme } = useUiStore();
  const { enabled: waitlistEnabled } = useWaitlistEnabled();

  logger.debug("Landing Home page loaded", {
    timestamp: new Date().toISOString(),
    currentTheme: theme,
    waitlistEnabled,
  });

  return (
    <Box>
      <HeroSection />
      <HowItWorksSection />
      <KeyFeaturesSection />
      <WhyChooseUsSection />
      <PricingTeaserSection />
      {waitlistEnabled ? <WaitlistSection /> : <FinalCtaSection />}
    </Box>
  );
}
