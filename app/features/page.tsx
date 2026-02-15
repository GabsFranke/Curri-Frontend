import type { Metadata } from "next";
import FeaturesPageClient from "./FeaturesPageClient";

export const metadata: Metadata = {
  title: 'Features - AI Resume Builder Tools | Curri',
  description: 'Explore Curri\'s AI-powered resume building features: profile builder, ATS optimization, professional templates, and career coaching. Everything you need to land your next job.',
  keywords: [
    'AI resume builder',
    'resume builder',
    'CV builder',
    'ATS optimization',
    'resume templates',
    'career coaching',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features',
  },
  openGraph: {
    title: 'Curri Features - AI Resume Builder Tools',
    description: 'AI-powered resume building, ATS optimization, professional templates, and career coaching.',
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
    title: 'Curri Features - AI Resume Builder Tools',
    description: 'AI-powered resume building, ATS optimization, and career coaching.',
    images: ['/twitter-image-features.png'],
  },
};

export default function FeaturesPage() {
  return <FeaturesPageClient />;
}
