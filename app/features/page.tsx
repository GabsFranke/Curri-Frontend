import FeaturePage from "@/components/features/FeaturePage";
import DiffWidget from "@/components/landing/widgets/DiffWidget";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { overviewContent } from "./featureContent";
import { featureMetadata } from "./featureMetadata";
import { loadRelatedPosts } from "./loadRelatedPosts";

export const metadata = featureMetadata(overviewContent);

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function FeaturesPage() {
  const relatedPosts = await loadRelatedPosts(overviewContent.blogKeywords);
  const { seo } = overviewContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        url={`https://curri-ai.com${seo.path}`}
        featureList={seo.featureList}
      />
      <FeaturePage content={overviewContent} visual={<DiffWidget />} relatedPosts={relatedPosts} />
    </>
  );
}
