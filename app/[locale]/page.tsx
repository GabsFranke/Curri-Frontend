import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { fetchBoardStats, fetchNewestBoardJobs } from "@/lib/jobs/publicJobsServer";
import { ogLocale, pageAlternates, localizedUrl } from "@/lib/i18n/seo";
import HomePageClient from "./HomePageClient";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "marketing" });
  const description = t("metadata.home.description");
  return {
    title: t("metadata.home.title"),
    description,
    authors: [{ name: 'Curri' }],
    alternates: pageAlternates('/', locale),
    openGraph: {
      type: 'website',
      locale: ogLocale(locale),
      title: t("metadata.home.shareTitle"),
      description,
      url: localizedUrl(locale, '/'),
      siteName: 'Curri',
      images: [
        {
          url: '/og-image.png',
          width: 1200,
          height: 630,
          alt: t("metadata.home.imageAlt"),
        }
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: t("metadata.home.title"),
      description,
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
}

/**
 * The home page. The board's stats (the hero's job count and field) and its
 * newest jobs (the jobs strip) are fetched in parallel, the same for every
 * visitor and kept 5 minutes by the server; either can be missing.
 */
export default async function HomePage() {
  const [boardStats, newestJobs] = await Promise.all([fetchBoardStats(), fetchNewestBoardJobs()]);
  return <HomePageClient boardStats={boardStats} newestJobs={newestJobs} />;
}
