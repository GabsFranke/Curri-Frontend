import { getTranslations } from "next-intl/server";
import en from "@/messages/en";
import { shareImage } from "@/lib/og/shareImage";
import { buildFeatureContent } from "../featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export { generateStaticParams } from "@/i18n/staticParams";
// A static export: the card's own words follow the locale, its alt text stays the English title.
export const alt = `${en.pages.features.applicationTracker.title} | Curri`;

// The locale comes from params: a share image is a route handler, where next-intl cannot read it itself.
export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pages" });
  const { applicationTrackerContent } = buildFeatureContent(t, locale);
  return shareImage({ label: applicationTrackerContent.eyebrow ?? t("features.ui.features"), title: applicationTrackerContent.title });
}
