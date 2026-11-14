import FeaturePage from "@/components/features/FeaturePage";
import CoachingVisual from "@/components/features/tour/CoachingVisual";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { careerCoachingContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const metadata = featureMetadata(careerCoachingContent);

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function CareerCoachingPage() {
  const relatedPosts = await loadRelatedPosts(careerCoachingContent.blogKeywords);
  const { seo } = careerCoachingContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        url={`https://curri-ai.com${seo.path}`}
        featureList={seo.featureList}
      />
      <FeaturePage content={careerCoachingContent} visual={<CoachingVisual />} relatedPosts={relatedPosts} />
    </>
  );
}
