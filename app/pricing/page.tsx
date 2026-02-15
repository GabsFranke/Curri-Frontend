import type { Metadata } from "next";
import PricingPageClient from "./PricingPageClient";

export const metadata: Metadata = {
  title: 'Pricing - Affordable AI Resume Builder | Curri',
  description: 'Transparent pricing for our AI resume builder. Pay only for what you use. No tiers, no hidden fees. 1:1 credit ratio - pay $6, get $6 in credits. One-time purchases never expire.',
  keywords: [
    'resume builder pricing',
    'AI resume builder cost',
    'affordable resume builder',
    'resume builder subscription',
  ],
  alternates: {
    canonical: 'https://curri-ai.com/pricing',
  },
  openGraph: {
    title: 'Curri Pricing - One Price, All Features',
    description: 'Transparent credit-based pricing. No tiers, no limits. Everyone gets 100% of features.',
    url: 'https://curri-ai.com/pricing',
    images: [
      {
        url: '/og-image-pricing.png',
        width: 1200,
        height: 630,
        alt: 'Curri Pricing',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Curri Pricing - One Price, All Features',
    description: 'Transparent credit-based pricing. No tiers, no limits.',
    images: ['/twitter-image-pricing.png'],
  },
};

export default function PricingPage() {
  return <PricingPageClient />;
}
