import type { Metadata } from "next";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: 'Multi-Agent CV Builder | AI-Powered Professional Resumes | Curri',
  description: 'Curri is the first multi-agent CV generator. A team of specialized AI agents work together to build personalized, professional resumes tailored to your skills and the jobs you want. Focus on your strengths; we\'ll perfect your presentation.',
  keywords: [
    'multi-agent CV builder',
    'agentic CV builder',
    'agentic AI',
    'AI CV builder',
    'AI agents',
    'multi-agent system',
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
    title: 'Curri - First Multi-Agent CV Builder | AI-Powered Professional Resumes',
    description: 'The first multi-agent CV generator. A team of specialized AI agents collaborate to build personalized, ATS-friendly resumes tailored to each job. Upload your resume, paste a job description, and get a perfect CV in seconds.',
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
    title: 'Curri - First Multi-Agent CV Builder',
    description: 'The first multi-agent CV generator. A team of specialized AI agents collaborate to build personalized, ATS-friendly resumes tailored to each job in seconds.',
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
