import type { Metadata } from "next";
import ResumeBuilderPageClient from "./ResumeBuilderPageClient";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";

export const metadata: Metadata = {
  title: 'Resume Builder - Create Professional Resumes Online | Curri',
  description: 'Build your professional resume with AI assistance. Import your existing CV, create your profile conversationally, or start from scratch. Manage all your career information in one place.',
  keywords: [
    'resume builder',
    'cv builder',
    'online resume builder',
    'professional resume',
    'resume maker',
    'cv maker',
    'create resume',
    'build cv',
    'resume creator',
    'cv creator',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/features/resume-builder',
  },
  openGraph: {
    title: 'Resume Builder - Create Professional Resumes | Curri',
    description: 'Build your professional resume with AI assistance. Import existing CVs, create profiles conversationally, and manage all career information.',
    url: 'https://curri-ai.com/features/resume-builder',
    images: [
      {
        url: '/og-image-features.png',
        width: 1200,
        height: 630,
        alt: 'Curri Resume Builder',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Resume Builder - Create Professional Resumes',
    description: 'Build your professional resume with AI assistance. Import, create, and manage your career profile.',
    images: ['/twitter-image-features.png'],
  },
};

export default function ResumeBuilderPage() {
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
          "Support for PDF and Word formats",
          "Automatic content optimization",
          "STAR method achievement framing",
        ]}
      />
      <ResumeBuilderPageClient />
    </>
  );
}
