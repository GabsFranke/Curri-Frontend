import type { Metadata } from "next";
import AtsOptimizationPageClient from "./AtsOptimizationPageClient";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";

export const metadata: Metadata = {
  title: 'ATS Resume Optimization - Beat Applicant Tracking Systems | Curri',
  description: 'Optimize your resume for ATS (Applicant Tracking Systems). Our AI analyzes job descriptions, extracts keywords, and tailors your content to pass ATS screening and reach human recruiters.',
  keywords: [
    'ats resume',
    'ats optimization',
    'applicant tracking system',
    'ats friendly resume',
    'beat ats',
    'ats resume checker',
    'ats compatible resume',
    'resume keywords',
    'ats scanner',
    'resume optimization',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features/ats-optimization',
  },
  openGraph: {
    title: 'ATS Resume Optimization - Beat Applicant Tracking Systems | Curri',
    description: 'Optimize your resume for ATS. AI-powered job analysis, keyword extraction, and content tailoring to pass ATS screening.',
    url: 'https://curri-ai.com/features/ats-optimization',
    images: [
      {
        url: '/og-image-features.png',
        width: 1200,
        height: 630,
        alt: 'Curri ATS Optimization',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ATS Resume Optimization - Beat Applicant Tracking Systems',
    description: 'Optimize your resume for ATS with AI-powered analysis and keyword integration.',
    images: ['/twitter-image-features.png'],
  },
};

export default function AtsOptimizationPage() {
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
      <AtsOptimizationPageClient />
    </>
  );
}
