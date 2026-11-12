import type { Metadata } from "next";
import { fetchBoardStats, fetchNewestBoardJobs } from "@/lib/jobs/publicJobsServer";
import HomePageClient from "./HomePageClient";

const TITLE = 'AI Resume Builder That Tailors Your CV to Each Job';
const DESCRIPTION =
  'Upload your CV, pick a job from the board or paste a posting, and Curri writes a CV tailored to it. Review each change, then download the PDF.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  authors: [{ name: 'Curri' }],
  alternates: {
    canonical: 'https://curri-ai.com',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: `${TITLE} | Curri`,
    description: DESCRIPTION,
    url: 'https://curri-ai.com',
    siteName: 'Curri',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Curri, the AI CV builder',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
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
