import FeaturePage from "@/components/features/FeaturePage";
import TailoringVisual from "@/components/features/tour/TailoringVisual";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { atsOptimizationContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const metadata = featureMetadata(atsOptimizationContent);

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function AtsOptimizationPage() {
  const relatedPosts = await loadRelatedPosts(atsOptimizationContent.blogKeywords);
  const { seo } = atsOptimizationContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        url={`https://curri-ai.com${seo.path}`}
        featureList={seo.featureList}
      />
      <FeaturePage content={atsOptimizationContent} visual={<TailoringVisual />} relatedPosts={relatedPosts} />
    </>
  );
}
