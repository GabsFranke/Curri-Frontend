import FeaturePage from "@/components/features/FeaturePage";
import ApplicationsVisual from "@/components/features/tour/ApplicationsVisual";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { applicationTrackerContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const metadata = featureMetadata(applicationTrackerContent);

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function ApplicationTrackerPage() {
  const relatedPosts = await loadRelatedPosts(applicationTrackerContent.blogKeywords);
  // The sample dates of the board count from this day, the same on the server and in the browser.
  const today = new Date().toISOString();
  const { seo } = applicationTrackerContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        url={`https://curri-ai.com${seo.path}`}
        featureList={seo.featureList}
      />
      <FeaturePage content={applicationTrackerContent} visual={<ApplicationsVisual today={today} />} relatedPosts={relatedPosts} />
    </>
  );
}
