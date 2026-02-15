import type { Metadata } from "next";
import ProfessionalTemplatesPageClient from "./ProfessionalTemplatesPageClient";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";

export const metadata: Metadata = {
  title: 'Professional Resume Templates - Customizable CV Templates | Curri',
  description: 'Choose from ATS-optimized and creative resume templates. Customize colors, fonts, and layouts. Create custom templates with AI assistance or modify existing designs to match your style.',
  keywords: [
    'resume templates',
    'cv templates',
    'professional resume templates',
    'cv template',
    'resume design',
    'cv design',
    'customizable resume',
    'resume layout',
    'modern resume templates',
    'ats friendly templates',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features/professional-templates',
  },
  openGraph: {
    title: 'Professional Resume Templates - Customizable CV Templates | Curri',
    description: 'ATS-optimized and creative resume templates with full customization. Create custom designs with AI assistance.',
    url: 'https://curri-ai.com/features/professional-templates',
    images: [
      {
        url: '/og-image-features.png',
        width: 1200,
        height: 630,
        alt: 'Curri Professional Templates',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Professional Resume Templates - Customizable CV Templates',
    description: 'ATS-optimized and creative resume templates with full customization and AI design assistance.',
    images: ['/twitter-image-features.png'],
  },
};

export default function ProfessionalTemplatesPage() {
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
      <ProfessionalTemplatesPageClient />
    </>
  );
}
