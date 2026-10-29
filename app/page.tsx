import type { Metadata } from "next";
import { fetchBoardStats, fetchNewestBoardJobs } from "@/lib/jobs/publicJobsServer";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: 'AI Resume Builder | Create ATS-Friendly Professional Resumes',
  description: 'Create job-winning resumes in minutes with AI. Upload your resume, paste a job description, and get a perfectly tailored, ATS-optimized CV. No forms, no templates to fill. Just results.',
  keywords: [
    'AI resume builder',
    'resume builder',
    'CV builder',
    'ATS resume builder',
    'ATS-friendly resume',
    'resume maker',
    'tailored resume',
    'resume generator',
    'ATS optimization',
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

/**
 * The home page. The board's stats (the hero's job count and field) and its
 * newest jobs (the jobs strip) are fetched in parallel, the same for every
 * visitor and kept 5 minutes by the server; either can be missing.
 */
export default async function HomePage() {
  const [boardStats, newestJobs] = await Promise.all([fetchBoardStats(), fetchNewestBoardJobs()]);
  return <HomePageClient boardStats={boardStats} newestJobs={newestJobs} />;
}
