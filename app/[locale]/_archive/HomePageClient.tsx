"use client";

import Box from "@mui/material/Box";
import HeroSection from "../components/landing/HeroSection";
import HowItWorksSection from "../components/landing/HowItWorksSection";
import KeyFeaturesSection from "../components/landing/KeyFeaturesSection";
import WhyChooseUsSection from "../components/landing/WhyChooseUsSection";
import PricingTeaserSection from "../components/landing/PricingTeaserSection";
import WaitlistSection from "../components/landing/WaitlistSection";
import FinalCtaSection from "../components/landing/FinalCtaSection";
import TrustSignals from "../components/common/TrustSignals";
import { 
  WebsiteStructuredData, 
  OrganizationStructuredData,
  VideoStructuredData 
} from "../components/common/StructuredData";
import { useWaitlistEnabled } from "@/hooks/useWaitlistEnabled";
import type { BoardStats } from "@/types/jobs.types";

export interface HomePageClientProps {
  /** The job board's open jobs and companies, from the server; null leaves them out of the hero. */
  boardStats?: BoardStats | null;
}

export default function HomePageClient({ boardStats = null }: HomePageClientProps) {
  const { enabled: waitlistEnabled } = useWaitlistEnabled();

  return (
    <>
      <WebsiteStructuredData />
      <OrganizationStructuredData />
      <VideoStructuredData />
      <Box>
        <HeroSection boardStats={boardStats} />
        <HowItWorksSection />
        <KeyFeaturesSection />
        <WhyChooseUsSection />
        <PricingTeaserSection />
        {waitlistEnabled ? <WaitlistSection /> : <FinalCtaSection />}
        <TrustSignals />
      </Box>
    </>
  );
}
