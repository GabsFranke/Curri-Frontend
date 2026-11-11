import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CtaBand, PRICE_LINE, START_FREE_HREF, START_FREE_LABEL } from "@/components/public";
import type { PublicTemplate } from "@/components/features/types";
import FeaturesTour from "@/components/features/tour/FeaturesTour";
import ApplicationsVisual from "@/components/features/tour/ApplicationsVisual";
import CoachingVisual from "@/components/features/tour/CoachingVisual";
import JobsVisual from "@/components/features/tour/JobsVisual";
import TailoringVisual from "@/components/features/tour/TailoringVisual";
import { RealTemplatesVisual, TemplatesVisual } from "@/components/features/visuals";
import ImportWidget from "@/components/landing/widgets/ImportWidget";
import { fetchBoardStats, fetchNewestBoardJobs } from "@/lib/jobs/publicJobsServer";
import { overviewContent, tourContent } from "@/app/features/featureContent";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";

export const metadata: Metadata = {
  title: "Features tour (development)",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Three templates for the visual, a 3D one in the middle (the chosen slot) when there is one. */
function pickThree(templates: PublicTemplate[]): PublicTemplate[] {
  const threeD = templates.find((template) => template.styles.some((style) => style.toLowerCase() === "3d"));
  if (!threeD) return templates.slice(0, 3);
  const others = templates.filter((template) => template !== threeD).slice(0, 2);
  return [others[0], threeD, others[1]];
}

/** The features overview as a tour, drawn from the app's real components. Development only (docs/DESIGN.md). */
export default async function FeaturesTourPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  // Each read may fail: a failure leaves its visual out or draws the sample.
  const [templates, jobs, stats] = await Promise.all([
    fetchAllPublicTemplates().catch(() => null),
    fetchNewestBoardJobs().catch(() => []),
    fetchBoardStats().catch(() => null),
  ]);
  const three = templates && templates.length >= 3 ? pickThree(templates) : null;

  return (
    <>
      <FeaturesTour
        content={tourContent}
        visuals={{
          profile: <ImportWidget />,
          tailoring: <TailoringVisual />,
          templates: three ? <RealTemplatesVisual templates={three} /> : <TemplatesVisual />,
          jobs: jobs.length > 0 ? <JobsVisual jobs={jobs} stats={stats} /> : undefined,
          applications: <ApplicationsVisual />,
          coaching: <CoachingVisual />,
        }}
      />
      <CtaBand
        title={overviewContent.ctaTitle}
        titleId="tour-cta-title"
        buttonLabel={START_FREE_LABEL}
        href={START_FREE_HREF}
        micro={PRICE_LINE}
      />
    </>
  );
}
