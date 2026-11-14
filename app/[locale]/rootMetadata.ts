import type { Metadata } from "next";

/** The Open Graph locale of each site locale. */
const OG_LOCALES: Record<string, string> = {
  en: "en_US",
  es: "es_ES",
  pt: "pt_BR",
  fr: "fr_FR",
  de: "de_DE",
  it: "it_IT",
};

/** The root layout's metadata, which every page inherits. */
export function rootMetadata(locale: string): Metadata {
  return {
    metadataBase: new URL('https://curri-ai.com'), // Primary domain (no www)
    title: {
      default: 'Curri - AI-Powered CV Builder | Create Professional Resumes',
      template: '%s | Curri'
    },
    description: 'Create personalized, professional CVs with AI assistance. Curri helps job seekers build optimized resumes tailored to specific roles using intelligent agents.',
    keywords: ['CV builder', 'resume builder', 'AI resume', 'AI CV', 'job application', 'career tools', 'professional CV', 'resume templates', 'ATS-friendly resume', 'CV generator'],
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
      locale: OG_LOCALES[locale] ?? OG_LOCALES.en,
      siteName: 'Curri',
      images: [
        {
          url: 'https://curri-ai.com/og-image.png',
          width: 1200,
          height: 630,
          alt: 'Curri - AI-Powered CV Builder',
        }
      ],
    },
    twitter: {
      card: 'summary_large_image',
      images: ['https://curri-ai.com/og-image.png'],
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
