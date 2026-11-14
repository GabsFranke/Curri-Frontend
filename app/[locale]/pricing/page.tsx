import type { Metadata } from "next";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney } from "@/lib/pricing";
import { localizedUrl, pageAlternates, pageOgLocale } from "@/lib/i18n/seo";
import PricingPageClient from "./PricingPageClient";

const DESCRIPTION =
  `AI resume builder pricing: $${SIGNUP_CREDIT} free credit at sign-up, then one-time credits that never expire ` +
  `or a subscription. Every feature on every account; CVs from about ${formatMoney(MODEL_PRICES.glm.cv)}.`;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: 'Pricing - Affordable AI Resume Builder',
    description: DESCRIPTION,
    keywords: [
      'resume builder pricing',
      'AI resume builder cost',
      'affordable resume builder',
      'resume builder subscription',
      'cheap resume builder',
      'GLM resume builder',
      'Claude resume builder',
    ],
    alternates: pageAlternates('/pricing', locale),
    openGraph: {
      siteName: 'Curri',
      ...pageOgLocale(locale),
      title: 'Curri Pricing - Every Feature on Every Account',
      description: DESCRIPTION,
      url: localizedUrl(locale, '/pricing'),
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
      title: 'Curri Pricing - Every Feature on Every Account',
      description: DESCRIPTION,
      images: ['/og-image.png'],
    },
  };
}

export default function PricingPage() {
  return <PricingPageClient />;
}
