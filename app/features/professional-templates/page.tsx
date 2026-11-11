import FeaturePage from "@/components/features/FeaturePage";
import TemplatesStrip from "@/components/features/TemplatesStrip";
import { RealTemplatesVisual, TemplatesVisual } from "@/components/features/visuals";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { professionalTemplatesContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";
import { loadTemplateGallery } from "../loadTemplateGallery";

export const metadata = featureMetadata(professionalTemplatesContent);

/** Related posts and the template gallery are read from the backend, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function ProfessionalTemplatesPage() {
  const [relatedPosts, gallery] = await Promise.all([
    loadRelatedPosts(professionalTemplatesContent.blogKeywords),
    loadTemplateGallery(),
  ]);
  const { seo } = professionalTemplatesContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        url={`https://curri-ai.com${seo.path}`}
        featureList={seo.featureList}
      />
      <FeaturePage
        content={professionalTemplatesContent}
        visual={gallery && gallery.data.length >= 3 ? <RealTemplatesVisual templates={gallery.data} /> : <TemplatesVisual />}
        relatedPosts={relatedPosts}
        afterHero={gallery && <TemplatesStrip templates={gallery} />}
      />
    </>
  );
}
