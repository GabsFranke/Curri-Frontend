import type { Metadata } from "next";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: 'AI-Powered CV Builder | Create Professional Resumes in Seconds | Curri',
  description: 'Curri\'s intelligent agents help you build personalized, professional resumes tailored to your skills and the jobs you want. Focus on your strengths; we\'ll perfect your presentation.',
  keywords: [
    'AI CV builder',
    'resume builder',
    'ATS-friendly resume',
    'job-specific CV',
    'AI resume writer',
    'professional CV maker',
    'tailored resume',
    'CV generator',
    'resume optimization',
    'career tools',
  ],
  authors: [{ name: 'Curri' }],
  alternates: {
    canonical: 'https://curri-ai.com',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'Curri - AI-Powered CV Builder | Create Professional Resumes',
    description: 'Build personalized, ATS-friendly resumes with AI assistance. Upload your resume, paste a job description, and get a tailored CV in seconds.',
    url: 'https://curri-ai.com',
    siteName: 'Curri',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Curri AI CV Builder - Create Professional Resumes',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@curri_ai',
    creator: '@curri_ai',
    title: 'Curri - AI-Powered CV Builder',
    description: 'Build personalized, ATS-friendly resumes with AI assistance in seconds.',
    images: ['/twitter-image.png'],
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
