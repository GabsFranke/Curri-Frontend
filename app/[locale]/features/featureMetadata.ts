import type { Metadata } from "next";
import type { FeatureSeo } from "@/components/features/types";
import { localizedUrl, pageAlternates, pageOgLocale } from "@/lib/i18n/seo";

/**
 * A feature page's `generateMetadata`, from the words in its content (anything with `seo`, the tour too): title,
 * description, canonical, hreflang and share card (its image is the route's `opengraph-image`).
 */
export function featureMetadata({ seo }: { seo: FeatureSeo }) {
  return async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    return {
      title: seo.title,
      description: seo.description,
      alternates: pageAlternates(seo.path, locale),
      openGraph: {
        siteName: "Curri",
        ...pageOgLocale(locale),
        title: `${seo.title} | Curri`,
        description: seo.description,
        url: localizedUrl(locale, seo.path),
      },
      twitter: {
        card: "summary_large_image",
        title: seo.title,
        description: seo.description,
      },
    };
  };
}
