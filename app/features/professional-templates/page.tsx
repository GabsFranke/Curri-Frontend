import type { Metadata } from "next";
import FeaturePage from "@/components/features/FeaturePage";
import TemplatesStrip from "@/components/features/TemplatesStrip";
import { RealTemplatesVisual, TemplatesVisual } from "@/components/features/visuals";
import { professionalTemplatesContent } from "../featureContent";
import { loadRelatedPosts } from "../loadRelatedPosts";
import { loadTemplateGallery } from "../loadTemplateGallery";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";

export const metadata: Metadata = {
  title: 'Professional Resume Templates - Customizable CV Templates',
  description: 'Choose from ATS-optimized and creative resume templates. Customize colors, fonts, and layouts. Create custom templates with AI assistance or modify existing designs to match your style.',
  keywords: [
    'resume templates',
    'professional resume templates',
    'CV templates',
    'resume design',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features/professional-templates',
  },
  openGraph: {
    siteName: 'Curri',
    title: 'Professional Resume Templates - Customizable CV Templates | Curri',
    description: 'ATS-optimized and creative resume templates with full customization. Create custom designs with AI assistance.',
    url: 'https://curri-ai.com/features/professional-templates',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Curri - AI-Powered CV Builder',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Professional Resume Templates - Customizable CV Templates',
    description: 'ATS-optimized and creative resume templates with full customization and AI design assistance.',
    images: ['/og-image.png'],
  },
};

/** Related posts and the template gallery are read from the backend, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function ProfessionalTemplatesPage() {
  const [relatedPosts, gallery] = await Promise.all([
    loadRelatedPosts(professionalTemplatesContent.blogKeywords),
    loadTemplateGallery(),
  ]);
  return (
    <>
      <FeatureStructuredData
        name="Professional Templates - Curri"
        description="Choose from ATS-optimized and creative resume templates. Customize colors, fonts, and layouts or create custom templates with AI assistance."
        url="https://curri-ai.com/features/professional-templates"
        featureList={[
          "ATS-optimized and creative templates",
          "Full style customization",
          "AI-powered template designer",
          "Custom layouts and structures",
          "Easy template switching",
          "20+ professional fonts",
        ]}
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
