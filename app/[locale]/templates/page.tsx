import FeaturePage from "@/components/features/FeaturePage";
import { RealTemplatesVisual, TemplatesVisual } from "@/components/features/visuals";
import { pickThree } from "@/components/features/pickThree";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import TemplatesStrip from "@/components/public-templates/TemplatesStrip";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import { templatesContent } from "../features/featureContent";
import { featureMetadata } from "../features/featureMetadata";
import { loadRelatedPosts } from "../features/loadRelatedPosts";

export const metadata = featureMetadata(templatesContent);

/** The templates and the related posts are read from the backend, kept by the Next server as long as its answers. */
export const revalidate = 300;

/**
 * Every public template: the feature page's layout with a gallery of real
 * templates right after the hero. When the backend cannot be read the page
 * keeps its hero with the drawn templates, its steps, FAQ and call to action.
 */
export default async function TemplatesPage() {
  const [templates, relatedPosts] = await Promise.all([
    fetchAllPublicTemplates(),
    loadRelatedPosts(templatesContent.blogKeywords),
  ]);
  const { seo } = templatesContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        url={`https://curri-ai.com${seo.path}`}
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
