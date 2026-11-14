import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import en from "@/messages/en";
import { buildFeatureContent } from "@/app/[locale]/features/featureContent";
import { shareImage } from "@/lib/og/shareImage";
import { fetchPublicTemplate } from "@/lib/templates/publicTemplatesServer";

export { contentType, size } from "@/lib/og/shareImage";
// A static export: the card's own words follow the locale, its alt text stays English.
export const alt = `${en.pages.publicTemplates.meta.shareLabel} | Curri`;

/*
 * Like the page, rendered on each request and kept by the Next server for
 * `revalidate` seconds.
 */
export const revalidate = 300;

/** One template's share image: its name under "Resume template". An unknown key or a failed read gets the /templates image's words, never an error. */
// The locale comes from params: a share image is a route handler, where next-intl cannot read it itself.
export default async function Image({ params }: { params: Promise<{ locale: string; key: string }> }) {
  const { locale, key } = await params;
  const t = await getTranslations({ locale, namespace: "pages" });
  try {
    const template = await fetchPublicTemplate(key, locale);
    if (template) return shareImage({ label: t("publicTemplates.meta.shareLabel"), title: template.name });
  } catch (error) {
    unstable_rethrow(error);
  }
  const { templatesContent } = buildFeatureContent(t, locale);
  return shareImage({ label: t("publicTemplates.meta.shareLabelTemplates"), title: templatesContent.title });
}
