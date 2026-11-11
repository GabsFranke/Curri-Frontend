import type { Metadata } from "next";
import type { FeatureContent } from "@/components/features/types";

const SITE = "https://curri-ai.com";

/** A feature page's metadata, from the words in its content: title, description, canonical and share card. */
export function featureMetadata({ seo }: FeatureContent): Metadata {
  const url = `${SITE}${seo.path}`;
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: url },
    openGraph: {
      siteName: "Curri",
      title: `${seo.title} | Curri`,
      description: seo.description,
      url,
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Curri, the AI CV builder" }],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: ["/og-image.png"],
    },
  };
}
