import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SITE_URL, ogLocale } from "@/lib/i18n/seo";

/** The root layout's metadata, which every page inherits. */
export async function rootMetadata(locale: string): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "marketing" });
  return {
    metadataBase: new URL(SITE_URL), // Primary domain (no www)
    title: {
      default: t("metadata.root.title"),
      template: '%s | Curri'
    },
    description: t("metadata.root.description"),
    keywords: t.raw("metadata.root.keywords") as string[],
    authors: [{ name: 'Curri' }],
    creator: 'Curri',
    publisher: 'Curri',
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    // A page without its own openGraph or twitter gets these, with its own title and description
    // filled in by Next. No URL: it would name the home page on every such page.
    openGraph: {
      type: 'website',
      locale: ogLocale(locale),
      siteName: 'Curri',
      images: [
        {
          url: `${SITE_URL}/og-image.png`,
          width: 1200,
          height: 630,
          alt: t("metadata.root.imageAlt"),
        }
      ],
    },
    twitter: {
      card: 'summary_large_image',
      images: [`${SITE_URL}/og-image.png`],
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
    verification: {
      // Add your verification codes when ready
      // To get Google Search Console verification code:
      // 1. Go to https://search.google.com/search-console
      // 2. Add property for curri-ai.com
      // 3. Choose "HTML tag" verification method
      // 4. Copy the content value and paste below
      // google: 'your-google-verification-code',
    },
  };
}
