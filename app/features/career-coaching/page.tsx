import type { Metadata } from "next";
import FeaturePage from "@/components/features/FeaturePage";
import DiffWidget from "@/components/landing/widgets/DiffWidget";
import { careerCoachingContent } from "../featureContent";
import { loadRelatedPosts } from "../loadRelatedPosts";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";

export const metadata: Metadata = {
  title: 'Career Coaching & Resume Advice - AI Career Coach',
  description: 'Get personalized career coaching and resume advice from AI. Profile quality audits, gap analysis, interview preparation, career strategy, and professional development guidance.',
  keywords: [
    'career coach',
    'career coaching',
    'career guidance',
    'interview preparation',
    'career strategy',
    'professional development',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features/career-coaching',
  },
  openGraph: {
    siteName: 'Curri',
    title: 'Career Coaching & Resume Advice - AI Career Coach | Curri',
    description: 'Personalized career coaching from AI. Profile audits, gap analysis, interview prep, and career strategy.',
    url: 'https://curri-ai.com/features/career-coaching',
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
    title: 'Career Coaching & Resume Advice - AI Career Coach',
    description: 'Personalized career coaching from AI. Profile audits, interview prep, and career strategy.',
    images: ['/og-image.png'],
  },
};

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function CareerCoachingPage() {
  const relatedPosts = await loadRelatedPosts(careerCoachingContent.blogKeywords);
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
      <FeaturePage content={careerCoachingContent} visual={<DiffWidget />} relatedPosts={relatedPosts} />
    </>
  );
}
