import { getLocale, getTranslations } from "next-intl/server";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { FaqSection, RelatedReadingSection } from "@/components/features/sections";
import { pickThree } from "@/components/features/pickThree";
import FeaturesTour from "@/components/features/tour/FeaturesTour";
import ApplicationsVisual from "@/components/features/tour/ApplicationsVisual";
import CoachingVisual from "@/components/features/tour/CoachingVisual";
import JobsVisual from "@/components/features/tour/JobsVisual";
import TailoringVisual from "@/components/features/tour/TailoringVisual";
import { RealTemplatesVisual, TemplatesVisual } from "@/components/features/visuals";
import ImportWidget from "@/components/landing/widgets/ImportWidget";
import { CtaBand, priceLine, startFreeLabel } from "@/components/public";
import { fetchBoardStats, fetchNewestBoardJobs } from "@/lib/jobs/publicJobsServer";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import { buildFeatureContent } from "./featureContent";
import { featureMetadata } from "./featureMetadata";
import { loadRelatedPosts } from "./loadRelatedPosts";

export const generateMetadata = featureMetadata("tourContent");

/** The related posts, the templates, the newest jobs and the board's size are kept by the Next server as long as their answers. */
export const revalidate = 300;

/**
 * The features overview as a tour: the hero, one band per part of Curri drawn
 * with the app's own components, the related reading, the FAQ and the closing
 * call to action. Each read fails soft (it returns nothing and logs), so a
 * failure leaves its part out or draws the sample and never breaks the page.
 */
export default async function FeaturesPage() {
  const locale = await getLocale();
  const { tourContent } = buildFeatureContent(await getTranslations("pages"), locale);
  const tCommon = await getTranslations("common");
  const [relatedPosts, templates, jobs, stats] = await Promise.all([
    loadRelatedPosts(tourContent.blogKeywords, locale),
    fetchAllPublicTemplates(locale),
    fetchNewestBoardJobs(),
    fetchBoardStats(),
  ]);
  // The sample dates of the applications board count from this day, the same on the server and in the browser.
  const today = new Date().toISOString();
  const { seo } = tourContent;

  const visuals = {
    profile: <ImportWidget />,
    tailoring: <TailoringVisual />,
    templates:
      templates && templates.length >= 3 ? <RealTemplatesVisual templates={pickThree(templates)} /> : <TemplatesVisual />,
    jobs: jobs.length > 0 ? <JobsVisual jobs={jobs} stats={stats} /> : undefined,
    applications: <ApplicationsVisual today={today} />,
    coaching: <CoachingVisual />,
  };

  // The hero is on the plain ground and the bands alternate from the first; the sections after them carry on.
  let band = tourContent.bands.filter((item) => visuals[item.id] != null).length;
  const nextAlt = () => band++ % 2 === 0;

  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        path={seo.path}
        featureList={seo.featureList}
      />
      <FeaturesTour content={tourContent} visuals={visuals} />
      <RelatedReadingSection posts={relatedPosts} alt={relatedPosts.length > 0 && nextAlt()} />
      <FaqSection title={tourContent.faqTitle} faqs={tourContent.faqs} alt={nextAlt()} />
      <CtaBand
        title={tourContent.ctaTitle}
        titleId="feature-cta-title"
        buttonLabel={startFreeLabel(tCommon, locale)}
        micro={priceLine(tCommon, locale)}
      />
    </>
  );
}
