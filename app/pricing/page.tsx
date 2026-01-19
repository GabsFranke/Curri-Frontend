import type { Metadata } from "next";
import PricingPageClient from "./PricingPageClient";

export const metadata: Metadata = {
  title: 'Pricing - Transparent Credit-Based CV Generation',
  description: 'Simple, transparent pricing. Buy credits, access all features. No tiers, no hidden fees. Pay only for what you use. 1:1 credit ratio - pay $6, get $6 in credits.',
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
