import { getLocale, getTranslations } from "next-intl/server";
import FeaturePage from "@/components/features/FeaturePage";
import TailoringVisual from "@/components/features/tour/TailoringVisual";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { buildFeatureContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const generateMetadata = featureMetadata("atsOptimizationContent");

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function AtsOptimizationPage() {
  const locale = await getLocale();
  const { atsOptimizationContent } = buildFeatureContent(await getTranslations("pages"), locale);
  const relatedPosts = await loadRelatedPosts(atsOptimizationContent.blogKeywords, locale);
  const { seo } = atsOptimizationContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        path={seo.path}
        featureList={seo.featureList}
      />
      <FeaturePage content={atsOptimizationContent} visual={<TailoringVisual />} relatedPosts={relatedPosts} />
    </>
  );
}
