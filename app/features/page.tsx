import type { Metadata } from "next";
import FeaturePage from "@/components/features/FeaturePage";
import DiffWidget from "@/components/landing/widgets/DiffWidget";
import { overviewContent } from "./featureContent";
import { loadRelatedPosts } from "./loadRelatedPosts";

export const metadata: Metadata = {
  title: 'Features - AI Resume Builder Tools',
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
    siteName: 'Curri',
    title: 'Curri Features - AI Resume Builder Tools',
    description: 'AI-powered resume building, ATS optimization, professional templates, and career coaching.',
    url: 'https://curri-ai.com/features',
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
    title: 'Curri Features - AI Resume Builder Tools',
    description: 'AI-powered resume building, ATS optimization, and career coaching.',
    images: ['/og-image.png'],
  },
};

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function FeaturesPage() {
  const relatedPosts = await loadRelatedPosts(overviewContent.blogKeywords);
  return <FeaturePage content={overviewContent} visual={<DiffWidget />} relatedPosts={relatedPosts} />;
}
