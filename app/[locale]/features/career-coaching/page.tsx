import { getLocale, getTranslations } from "next-intl/server";
import FeaturePage from "@/components/features/FeaturePage";
import CoachingVisual from "@/components/features/tour/CoachingVisual";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { buildFeatureContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const generateMetadata = featureMetadata("careerCoachingContent");

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function CareerCoachingPage() {
  const locale = await getLocale();
  const { careerCoachingContent } = buildFeatureContent(await getTranslations("pages"), locale);
  const relatedPosts = await loadRelatedPosts(careerCoachingContent.blogKeywords, locale);
  const { seo } = careerCoachingContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        path={seo.path}
        featureList={seo.featureList}
      />
      <FeaturePage content={careerCoachingContent} visual={<CoachingVisual />} relatedPosts={relatedPosts} />
    </>
  );
}
