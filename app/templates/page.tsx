import FeaturePage from "@/components/features/FeaturePage";
import { RealTemplatesVisual, TemplatesVisual } from "@/components/features/visuals";
import type { PublicTemplate } from "@/components/features/types";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import TemplatesGallery from "@/components/public-templates/TemplatesGallery";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import { templatesContent } from "../features/featureContent";
import { featureMetadata } from "../features/featureMetadata";
import { loadRelatedPosts } from "../features/loadRelatedPosts";

export const metadata = featureMetadata(templatesContent);

/** The templates and the related posts are read from the backend, kept by the Next server as long as its answers. */
export const revalidate = 300;

/** Three templates for the hero's visual, a 3D one in the middle (the chosen slot) when there is one. */
function pickThree(templates: PublicTemplate[]): PublicTemplate[] {
  const threeD = templates.find((template) => template.styles.some((style) => style.toLowerCase() === "3d"));
  if (!threeD) return templates.slice(0, 3);
  const others = templates.filter((template) => template !== threeD).slice(0, 2);
  return [others[0], threeD, others[1]];
}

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
        afterHero={templates && templates.length > 0 ? <TemplatesGallery templates={templates} /> : undefined}
      />
    </>
  );
}
