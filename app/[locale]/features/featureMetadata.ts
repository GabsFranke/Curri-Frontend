import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { localizedUrl, pageAlternates, pageOgLocale } from "@/lib/i18n/seo";
import { buildFeatureContent } from "./featureContent";

/**
 * A feature page's `generateMetadata`, from the words in its content (`name` is one of
 * `buildFeatureContent`'s, the tour too): title, description, canonical, hreflang and share card
 * (its image is the route's `opengraph-image`).
 */
export function featureMetadata(name: keyof Omit<ReturnType<typeof buildFeatureContent>, "allFeatureContent">) {
  return async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const { seo } = buildFeatureContent(await getTranslations({ locale, namespace: "pages" }), locale)[name];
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
