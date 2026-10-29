import type { Metadata } from "next";
import FeaturePage from "@/components/features/FeaturePage";
import DiffWidget from "@/components/landing/widgets/DiffWidget";
import { atsOptimizationContent } from "../featureContent";
import { loadRelatedPosts } from "../loadRelatedPosts";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";

export const metadata: Metadata = {
  title: 'ATS Resume Optimization - Beat Applicant Tracking Systems',
  description: 'Optimize your resume for ATS (Applicant Tracking Systems). Our AI analyzes job descriptions, extracts keywords, and tailors your content to pass ATS screening and reach human recruiters.',
  keywords: [
    'ATS optimization',
    'ATS resume',
    'ATS-friendly resume',
    'beat ATS',
    'resume optimization',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features/ats-optimization',
  },
  openGraph: {
    siteName: 'Curri',
    title: 'ATS Resume Optimization - Beat Applicant Tracking Systems | Curri',
    description: 'Optimize your resume for ATS. AI-powered job analysis, keyword extraction, and content tailoring to pass ATS screening.',
    url: 'https://curri-ai.com/features/ats-optimization',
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
    title: 'ATS Resume Optimization - Beat Applicant Tracking Systems',
    description: 'Optimize your resume for ATS with AI-powered analysis and keyword integration.',
    images: ['/og-image.png'],
  },
};

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function AtsOptimizationPage() {
  const relatedPosts = await loadRelatedPosts(atsOptimizationContent.blogKeywords);
  return (
    <>
      <FeatureStructuredData
        name="ATS Optimization - Curri"
        description="Optimize your resume for ATS. AI-powered job analysis, keyword extraction, and content tailoring to pass ATS screening."
        url="https://curri-ai.com/features/ats-optimization"
        featureList={[
          "AI-powered job description analysis",
          "Automatic keyword extraction and integration",
          "ATS-compatible formatting",
          "Natural language optimization",
          "Support for major ATS platforms",
          "STAR method achievement framing",
        ]}
      />
      <FeaturePage content={atsOptimizationContent} visual={<DiffWidget />} relatedPosts={relatedPosts} />
    </>
  );
}
