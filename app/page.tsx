import type { Metadata } from "next";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: 'AI-Powered CV Builder | Create Professional Resumes',
  description: 'Curri\'s intelligent agents help you build personalized, professional resumes tailored to your skills and the jobs you want. Focus on your strengths; we\'ll perfect your presentation.',
  alternates: {
    canonical: 'https://curri-ai.com',
  },
  openGraph: {
    title: 'Curri - AI-Powered CV Builder',
    description: 'Build personalized, professional resumes with AI assistance. Get noticed by employers.',
    url: 'https://curri-ai.com',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Curri AI CV Builder',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Curri - AI-Powered CV Builder',
    description: 'Build personalized, professional resumes with AI assistance.',
    images: ['/twitter-image.png'],
  },
};

export default function HomePage() {
  return <HomePageClient />;
}
