import { getLocale, getTranslations } from "next-intl/server";
import FeaturePage from "@/components/features/FeaturePage";
import ApplicationsVisual from "@/components/features/tour/ApplicationsVisual";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { buildFeatureContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const generateMetadata = featureMetadata("applicationTrackerContent");

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function ApplicationTrackerPage() {
  const locale = await getLocale();
  const { applicationTrackerContent } = buildFeatureContent(await getTranslations("pages"), locale);
  const relatedPosts = await loadRelatedPosts(applicationTrackerContent.blogKeywords, locale);
  // The sample dates of the board count from this day, the same on the server and in the browser.
  const today = new Date().toISOString();
  const { seo } = applicationTrackerContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        path={seo.path}
        featureList={seo.featureList}
      />
      <FeaturePage content={applicationTrackerContent} visual={<ApplicationsVisual today={today} />} relatedPosts={relatedPosts} />
    </>
  );
}
