import type { Metadata } from "next";
import CareerCoachingPageClient from "./CareerCoachingPageClient";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";

export const metadata: Metadata = {
  title: 'Career Coaching & Resume Advice - AI Career Coach | Curri',
  description: 'Get personalized career coaching and resume advice from AI. Profile quality audits, gap analysis, interview preparation, career strategy, and professional development guidance.',
  keywords: [
    'career coach',
    'career coaching',
    'resume advice',
    'career guidance',
    'interview preparation',
    'career strategy',
    'professional development',
    'career mentor',
    'job search help',
    'career counseling',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features/career-coaching',
  },
  openGraph: {
    title: 'Career Coaching & Resume Advice - AI Career Coach | Curri',
    description: 'Personalized career coaching from AI. Profile audits, gap analysis, interview prep, and career strategy.',
    url: 'https://curri-ai.com/features/career-coaching',
    images: [
      {
        url: '/og-image-features.png',
        width: 1200,
        height: 630,
        alt: 'Curri Career Coaching',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Career Coaching & Resume Advice - AI Career Coach',
    description: 'Personalized career coaching from AI. Profile audits, interview prep, and career strategy.',
    images: ['/twitter-image-features.png'],
  },
};

export default function CareerCoachingPage() {
  return (
    <>
      <FeatureStructuredData
        name="Career Coaching - Curri"
        description="Get personalized career coaching and resume advice from AI. Profile quality audits, gap analysis, interview preparation, and career strategy."
        url="https://curri-ai.com/features/career-coaching"
        featureList={[
          "Strategic career coaching",
          "Profile quality audits",
          "Gap analysis and recommendations",
          "Interview preparation",
          "Career transition guidance",
          "24/7 availability",
        ]}
      />
      <CareerCoachingPageClient />
    </>
  );
}
