import { useLocale, useTranslations } from "next-intl";
import { SITE_URL, inLanguage, localizedUrl } from "@/lib/i18n/seo";

export function WebsiteStructuredData() {
  const locale = useLocale();
  const t = useTranslations("common");
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Curri",
    description: t("structuredData.description"),
    url: localizedUrl(locale, "/"),
    ...inLanguage(locale),
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    browserRequirements: t("structuredData.browserRequirements"),
    // No offers: the prices are the backend's Lemon Squeezy variants, set at deploy time, so none
    // here could be kept true. No rating either: the site shows no reviews.
    // The list includes the levels the settings offer and the model families the pricing toggle names.
    featureList: t.raw("structuredData.featureList") as string[],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}

export function OrganizationStructuredData() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Curri",
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    // No sameAs: the site links no social profile of its own.
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "Customer Support",
      // The footer's Contact address.
      email: "contact@curri-ai.com",
      availableLanguage: "English",
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}

/** schema.org FAQPage of `faqs`, which the page must show word for word (Google's rule for FAQ markup). */
export function FAQStructuredData({ faqs }: { faqs: { question: string; answer: string }[] }) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />;
}
