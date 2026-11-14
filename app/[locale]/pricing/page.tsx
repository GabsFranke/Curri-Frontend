import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MODEL_PRICES, SIGNUP_CREDIT } from "@/lib/pricing";
import { localizedUrl, pageAlternates, pageOgLocale } from "@/lib/i18n/seo";
import PricingPageClient from "./PricingPageClient";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "marketing" });
  const description = t("metadata.pricing.description", { credit: SIGNUP_CREDIT, cvPrice: MODEL_PRICES.glm.cv });
  return {
    title: t("metadata.pricing.title"),
    description,
    keywords: t.raw("metadata.pricing.keywords") as string[],
    alternates: pageAlternates('/pricing', locale),
    openGraph: {
      siteName: 'Curri',
      ...pageOgLocale(locale),
      title: t("metadata.pricing.shareTitle"),
      description,
      url: localizedUrl(locale, '/pricing'),
      images: [
        {
          url: '/og-image.png',
          width: 1200,
          height: 630,
          alt: t("metadata.pricing.imageAlt"),
        }
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: t("metadata.pricing.shareTitle"),
      description,
      images: ['/og-image.png'],
    },
  };
}

export default function PricingPage() {
  return <PricingPageClient />;
}
