import { getLocale, getTranslations } from "next-intl/server";
import FeaturePage from "@/components/features/FeaturePage";
import ImportWidget from "@/components/landing/widgets/ImportWidget";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { buildFeatureContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const generateMetadata = featureMetadata("resumeBuilderContent");

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function ResumeBuilderPage() {
  const locale = await getLocale();
  const { resumeBuilderContent } = buildFeatureContent(await getTranslations("pages"), locale);
  const relatedPosts = await loadRelatedPosts(resumeBuilderContent.blogKeywords, locale);
  const { seo } = resumeBuilderContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        path={seo.path}
        featureList={seo.featureList}
      />
      <FeaturePage content={resumeBuilderContent} visual={<ImportWidget />} relatedPosts={relatedPosts} />
    </>
  );
}
