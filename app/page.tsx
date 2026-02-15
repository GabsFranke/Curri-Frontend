import type { Metadata } from "next";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: 'AI Resume Builder | Create ATS-Friendly Professional Resumes | Curri',
  description: 'Create job-winning resumes in minutes with AI. Upload your resume, paste a job description, and get a perfectly tailored, ATS-optimized CV. No forms, no templates to fill. Just results.',
  keywords: [
    'AI resume builder',
    'resume builder',
    'AI CV builder',
    'ATS resume builder',
    'ATS-friendly resume',
    'professional resume builder',
    'resume maker',
    'CV builder online',
    'job-specific resume',
    'AI resume writer',
    'resume optimizer',
    'tailored resume',
    'resume generator',
    'ATS optimization',
    'career tools',
  ],
  authors: [{ name: 'Curri' }],
  alternates: {
    canonical: 'https://curri-ai.com',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'Curri - AI Resume Builder | Create ATS-Friendly Professional Resumes',
    description: 'Create job-winning resumes in minutes with AI. Upload your resume, paste a job description, and get a perfectly tailored, ATS-optimized CV. Powered by advanced multi-agent AI technology.',
    url: 'https://curri-ai.com',
    siteName: 'Curri',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Curri AI Resume Builder - Create Professional ATS-Friendly Resumes',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@curri_ai',
    creator: '@curri_ai',
    title: 'Curri - AI Resume Builder | ATS-Optimized Resumes',
    description: 'Create job-winning resumes in minutes. Upload your resume, paste a job description, get a perfectly tailored CV. Powered by advanced AI.',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function HomePage() {
  return <HomePageClient />;
}
