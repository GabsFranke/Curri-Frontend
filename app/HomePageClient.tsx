"use client";

import { CtaBand, START_FREE_HREF } from "@/components/public";
import { OrganizationStructuredData, WebsiteStructuredData } from "@/components/common/StructuredData";
import HeroSection from "@/components/landing/HeroSection";
import HomeFaq from "@/components/landing/HomeFaq";
import JobsStrip from "@/components/landing/JobsStrip";
import LiveSample from "@/components/landing/LiveSample";
import PricingSection from "@/components/landing/PricingSection";
import StepsSection from "@/components/landing/StepsSection";
import WaitlistSection from "@/components/landing/WaitlistSection";
import { useWaitlistEnabled } from "@/hooks/useWaitlistEnabled";
import { SIGNUP_CREDIT } from "@/lib/pricing";
import type { BoardStats, FeedItem } from "@/types/jobs.types";

export interface HomePageClientProps {
  /** The job board's stats, from the server; null leaves the counts out. */
  boardStats?: BoardStats | null;
  /** The board's newest jobs, from the server, for the jobs strip. */
  newestJobs?: FeedItem[];
}

/** The home page: hero, a sample session, how it works, the job board, pricing, FAQ and the closing call to action. */
export default function HomePageClient({ boardStats = null, newestJobs = [] }: HomePageClientProps) {
  const { enabled: waitlistEnabled } = useWaitlistEnabled();

  return (
    <>
      <WebsiteStructuredData />
      <OrganizationStructuredData />
      <HeroSection boardStats={boardStats} />
      <LiveSample />
      <StepsSection />
      <JobsStrip jobs={boardStats?.jobs ?? null} items={newestJobs} />
      <PricingSection />
      <HomeFaq />
      {waitlistEnabled ? (
        <WaitlistSection />
      ) : (
        <CtaBand
          title="Your next application, tailored."
          titleId="cta-title"
          buttonLabel={`Start free with $${SIGNUP_CREDIT} credit`}
          href={START_FREE_HREF}
          micro="No subscription needed"
        />
      )}
    </>
  );
}
