import { getLocale, getTranslations } from "next-intl/server";
import FeaturePage from "@/components/features/FeaturePage";
import { RealTemplatesVisual, TemplatesVisual } from "@/components/features/visuals";
import { pickThree } from "@/components/features/pickThree";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import TemplatesStrip from "@/components/public-templates/TemplatesStrip";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import { buildFeatureContent } from "../features/featureContent";
import { featureMetadata } from "../features/featureMetadata";
import { loadRelatedPosts } from "../features/loadRelatedPosts";

export const generateMetadata = featureMetadata("templatesContent");

/** The templates and the related posts are read from the backend, kept by the Next server as long as its answers. */
export const revalidate = 300;

/**
 * Every public template: the feature page's layout with a gallery of real
 * templates right after the hero. When the backend cannot be read the page
 * keeps its hero with the drawn templates, its steps, FAQ and call to action.
 */
export default async function TemplatesPage() {
  const locale = await getLocale();
  const { templatesContent } = buildFeatureContent(await getTranslations("pages"), locale);
  const [templates, relatedPosts] = await Promise.all([
    fetchAllPublicTemplates(locale),
    loadRelatedPosts(templatesContent.blogKeywords, locale),
  ]);
  const { seo } = templatesContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        path={seo.path}
        featureList={seo.featureList}
      />
      <FeaturePage
        content={templatesContent}
        visual={templates && templates.length >= 3 ? <RealTemplatesVisual templates={pickThree(templates)} /> : <TemplatesVisual />}
        relatedPosts={relatedPosts}
        afterHero={templates && templates.length > 0 ? <TemplatesStrip templates={templates} /> : undefined}
      />
    </>
  );
}
