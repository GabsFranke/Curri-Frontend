import type { Metadata } from "next";
import FeaturePage from "@/components/features/FeaturePage";
import ImportWidget from "@/components/landing/widgets/ImportWidget";
import { resumeBuilderContent } from "../featureContent";
import { loadRelatedPosts } from "../loadRelatedPosts";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";

export const metadata: Metadata = {
  title: 'Resume Builder - Create Professional Resumes Online',
  description: 'Build your professional resume with AI assistance. Import your existing CV, create your profile conversationally, or start from scratch. Manage all your career information in one place.',
  keywords: [
    'resume builder',
    'CV builder',
    'online resume builder',
    'resume creator',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features/resume-builder',
  },
  openGraph: {
    siteName: 'Curri',
    title: 'Resume Builder - Create Professional Resumes | Curri',
    description: 'Build your professional resume with AI assistance. Import existing CVs, create profiles conversationally, and manage all career information.',
    url: 'https://curri-ai.com/features/resume-builder',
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
    title: 'Resume Builder - Create Professional Resumes',
    description: 'Build your professional resume with AI assistance. Import, create, and manage your career profile.',
    images: ['/og-image.png'],
  },
};

/** Related posts are read from the blog, kept by the Next server as long as its answers. */
export const revalidate = 300;

export default async function ResumeBuilderPage() {
  const relatedPosts = await loadRelatedPosts(resumeBuilderContent.blogKeywords);
  return (
    <>
      <FeatureStructuredData
        name="Resume Builder - Curri"
        description="Build your professional resume with AI assistance. Import your existing CV, create your profile conversationally, or start from scratch."
        url="https://curri-ai.com/features/resume-builder"
        featureList={[
          "AI-powered resume import and enhancement",
          "Conversational profile building",
          "Complete career profile management",
          "Support for PDF format",
          "Automatic content optimization",
          "STAR method achievement framing",
        ]}
      />
      <FeaturePage content={resumeBuilderContent} visual={<ImportWidget />} relatedPosts={relatedPosts} />
    </>
  );
}
