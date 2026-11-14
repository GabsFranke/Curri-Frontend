import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { PublicTemplate } from "@/components/features/types";
import { BreadcrumbStructuredData } from "@/components/common/BreadcrumbStructuredData";
import TemplateDetail from "@/components/public-templates/TemplateDetail";
import { SITE_URL, localizedUrl, pageAlternates, pageOgLocale, inLanguage } from "@/lib/i18n/seo";
import { cutAtWord } from "@/lib/templates/publicTemplateStyles";
import { fetchAllPublicTemplates, fetchPublicTemplate } from "@/lib/templates/publicTemplatesServer";

/*
 * Rendered on each request (no generateStaticParams), like a blog post: a
 * build without the backend caches nothing, and a failure is never kept. The
 * backend's answers are kept by the Next server for `revalidate` seconds.
 */
export const revalidate = 300;

/** The longest meta description search results show in full. */
const MAX_DESCRIPTION = 160;
/** How many other templates are shown under a template. */
const MORE_TEMPLATES = 6;

interface TemplatePageProps {
  params: Promise<{ locale: string; key: string }>;
}

export async function generateMetadata({ params }: TemplatePageProps): Promise<Metadata> {
  const { locale, key } = await params;
  const t = await getTranslations({ locale, namespace: "pages" });
  let template: PublicTemplate | null;
  try {
    template = await fetchPublicTemplate(key, locale);
  } catch (error) {
    // The page reaches its error page; a rejected metadata would render no robots tag at all.
    unstable_rethrow(error);
    return { title: t("publicTemplates.meta.fallbackTitle"), robots: { index: false, follow: false } };
  }
  if (!template) return { title: t("publicTemplates.meta.notFound"), robots: { index: false, follow: false } };
  const title = t("publicTemplates.meta.title", { name: template.name });
  const description = cutAtWord(
    template.description || t("publicTemplates.meta.description", { name: template.name }),
    MAX_DESCRIPTION
  );
  const path = `/templates/${template.key}`;
  return {
    title,
    description,
    alternates: pageAlternates(path, locale),
    openGraph: { siteName: "Curri", ...pageOgLocale(locale), title, description, url: localizedUrl(locale, path) },
    twitter: { card: "summary_large_image", title, description },
  };
}

/**
 * One template on a sample CV: its first two pages, its facts and Use this
 * template, then other templates (those sharing its first style, else the
 * newest). An unknown key is a 404; a failure to read it reaches `error.tsx`.
 */
export default async function TemplatePage({ params }: TemplatePageProps) {
  const { locale, key } = await params;
  const t = await getTranslations({ locale, namespace: "pages" });
  const [template, all] = await Promise.all([fetchPublicTemplate(key, locale), fetchAllPublicTemplates(locale)]);
  if (!template) notFound();

  const others = (all ?? []).filter((other) => other.id !== template.id);
  const style = template.styles[0];
  const sharing = style ? others.filter((other) => other.styles.includes(style)) : [];
  const more = (sharing.length > 0 ? sharing : others).slice(0, MORE_TEMPLATES);
  const url = localizedUrl(locale, `/templates/${template.key}`);
  const webPage = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: t("publicTemplates.meta.title", { name: template.name }),
    ...(template.description && { description: template.description }),
    url,
    ...inLanguage(locale),
    isPartOf: { "@type": "WebSite", name: "Curri", url: localizedUrl(locale, "/") },
    primaryImageOfPage: { "@type": "ImageObject", url: `${SITE_URL}${template.pages[0] ?? template.card}` },
  };

  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: t("publicTemplates.detail.home"), url: localizedUrl(locale, "/") },
          { name: t("publicTemplates.detail.templates"), url: localizedUrl(locale, "/templates") },
          { name: template.name, url },
        ]}
      />
      <script
        type="application/ld+json"
        // A "<" in the description must not close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPage).replace(/</g, "\\u003c") }}
      />
      <TemplateDetail
        template={template}
        more={more}
        moreTitle={sharing.length > 0 ? t("publicTemplates.detail.moreStyle", { style }) : t("publicTemplates.detail.more")}
      />
    </>
  );
}
