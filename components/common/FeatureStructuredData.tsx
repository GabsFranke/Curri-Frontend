import { useLocale } from "next-intl";
import { inLanguage, localizedUrl } from "@/lib/i18n/seo";

/** The feature page at `path` (its site path) as a schema.org WebPage of the site, in the visitor's locale. */
export function FeatureStructuredData({
  name,
  description,
  path,
  featureList,
}: {
  name: string;
  description: string;
  path: string;
  featureList: string[];
}) {
  const locale = useLocale();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name,
    description,
    url: localizedUrl(locale, path),
    ...inLanguage(locale),
    isPartOf: {
      "@type": "WebSite",
      name: "Curri",
      url: localizedUrl(locale, "/"),
    },
    about: {
      "@type": "SoftwareApplication",
      name: "Curri",
      applicationCategory: "BusinessApplication",
      featureList,
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}
