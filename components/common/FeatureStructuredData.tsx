export function FeatureStructuredData({
  name,
  description,
  url,
  featureList,
}: {
  name: string;
  description: string;
  url: string;
  featureList: string[];
}) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name,
    description,
    url,
    isPartOf: {
      "@type": "WebSite",
      name: "Curri - AI CV Builder",
      url: "https://curri-ai.com",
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
