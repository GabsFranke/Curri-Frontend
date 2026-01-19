import type { Metadata } from "next";
import FeaturesPageClient from "./FeaturesPageClient";

export const metadata: Metadata = {
  title: 'Features - AI CV Generation & Professional Templates',
  description: 'Discover Curri\'s powerful features: AI-powered content generation, professional ATS-friendly templates, effortless CV tailoring, and intelligent job matching.',
  alternates: {
    canonical: 'https://curri-ai.com/features',
  },
  openGraph: {
    title: 'Curri Features - AI CV Generation & Professional Templates',
    description: 'AI-powered content generation, professional templates, and effortless CV tailoring for job seekers.',
    url: 'https://curri-ai.com/features',
    images: [
      {
        url: '/og-image-features.png',
        width: 1200,
        height: 630,
        alt: 'Curri Features',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Curri Features - AI CV Generation',
    description: 'AI-powered content generation, professional templates, and effortless CV tailoring.',
    images: ['/twitter-image-features.png'],
  },
};

export default function FeaturesPage() {
  return <FeaturesPageClient />;
}
