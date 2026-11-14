import FeaturePage from "@/components/features/FeaturePage";
import ImportWidget from "@/components/landing/widgets/ImportWidget";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { resumeBuilderContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const metadata = featureMetadata(resumeBuilderContent);

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function ResumeBuilderPage() {
  const relatedPosts = await loadRelatedPosts(resumeBuilderContent.blogKeywords);
  const { seo } = resumeBuilderContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        url={`https://curri-ai.com${seo.path}`}
        featureList={seo.featureList}
      />
      <FeaturePage content={resumeBuilderContent} visual={<ImportWidget />} relatedPosts={relatedPosts} />
    </>
  );
}
