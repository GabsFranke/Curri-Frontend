"use client";

import { useTranslations } from "next-intl";
import { CtaBand } from "@/components/public";
import { OrganizationStructuredData, WebsiteStructuredData } from "@/components/common/StructuredData";
import HeroSection from "@/components/landing/HeroSection";
import HomeFaq from "@/components/landing/HomeFaq";
import JobsStrip from "@/components/landing/JobsStrip";
import LiveSample from "@/components/landing/LiveSample";
import PricingSection from "@/components/landing/PricingSection";
import StepsSection from "@/components/landing/StepsSection";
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
  const t = useTranslations("marketing");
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
      <CtaBand
        title={t("home.cta.title")}
        titleId="cta-title"
        buttonLabel={t("home.cta.button", { credit: SIGNUP_CREDIT })}
        micro={t("home.cta.micro")}
      />
    </>
  );
}
