"use client";

import React from "react";
import Box from "@mui/material/Box";
import HeroSection from "../components/landing/HeroSection";
import HowItWorksSection from "../components/landing/HowItWorksSection";
import KeyFeaturesSection from "../components/landing/KeyFeaturesSection";
import WhyChooseUsSection from "../components/landing/WhyChooseUsSection";
import PricingTeaserSection from "../components/landing/PricingTeaserSection";
import FinalCtaSection from "../components/landing/FinalCtaSection";
// Import other landing page sections here as they are created
// import PricingTeaserSection from "../components/landing/PricingTeaserSection";
// import FinalCtaSection from "../components/landing/FinalCtaSection";
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";

export default function HomePage() {
  const { theme } = useUiStore(); // Example usage of uiStore if needed for the page

  logger.debug("Landing Home page loaded", {
    timestamp: new Date().toISOString(),
    currentTheme: theme,
  });

  return (
    <Box>
      <HeroSection />
      <HowItWorksSection />
      <KeyFeaturesSection />
      <WhyChooseUsSection />
      <PricingTeaserSection />
      <FinalCtaSection />
    </Box>
  );
}
