import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import type { PublicTemplate } from "@/components/features/types";
import { BreadcrumbStructuredData } from "@/components/common/BreadcrumbStructuredData";
import TemplateDetail from "@/components/public-templates/TemplateDetail";
import { cutAtWord, styleGroups } from "@/lib/templates/publicTemplateStyles";
import { fetchAllPublicTemplates, fetchPublicTemplate } from "@/lib/templates/publicTemplatesServer";

/*
 * Rendered on each request (no generateStaticParams), like a blog post: a
 * build without the backend caches nothing, and a failure is never kept. The
 * backend's answers are kept by the Next server for `revalidate` seconds.
 */
export const revalidate = 300;

const SITE = "https://curri-ai.com";
/** The longest meta description search results show in full. */
const MAX_DESCRIPTION = 160;
/** How many other templates are shown under a template. */
const MORE_TEMPLATES = 6;

interface TemplatePageProps {
  params: Promise<{ key: string }>;
}

export async function generateMetadata({ params }: TemplatePageProps): Promise<Metadata> {
  const { key } = await params;
  let template: PublicTemplate | null;
  try {
    template = await fetchPublicTemplate(key);
  } catch (error) {
    // The page reaches its error page; a rejected metadata would render no robots tag at all.
    unstable_rethrow(error);
    return { title: "Resume Templates", robots: { index: false, follow: false } };
  }
  if (!template) return { title: "Template not found", robots: { index: false, follow: false } };
  const title = `${template.name} Resume Template`;
  const description = cutAtWord(
    template.description || `Preview the ${template.name} resume template on a sample CV, then use it for your own CV with Curri.`,
    MAX_DESCRIPTION
  );
  const url = `${SITE}/templates/${template.key}`;
  const image = `${SITE}${template.pages[0] ?? template.card}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { siteName: "Curri", title, description, url, images: [{ url: image, alt: `${template.name} resume template` }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/**
 * One template on a sample CV: its first two pages, its facts and Use this
 * template, then other templates (those sharing its first style, else the
 * newest). An unknown key is a 404; a failure to read it reaches `error.tsx`.
 */
export default async function TemplatePage({ params }: TemplatePageProps) {
  const { key } = await params;
  const [template, all] = await Promise.all([fetchPublicTemplate(key), fetchAllPublicTemplates()]);
  if (!template) notFound();

  const others = (all ?? []).filter((other) => other.id !== template.id);
  const style = template.styles[0];
  const sharing = style ? others.filter((other) => other.styles.includes(style)) : [];
  const more = (sharing.length > 0 ? sharing : others).slice(0, MORE_TEMPLATES);
  const url = `${SITE}/templates/${template.key}`;
  const webPage = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${template.name} Resume Template`,
    ...(template.description && { description: template.description }),
    url,
    isPartOf: { "@type": "WebSite", name: "Curri", url: SITE },
    primaryImageOfPage: { "@type": "ImageObject", url: `${SITE}${template.pages[0] ?? template.card}` },
  };

  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: "Home", url: SITE },
          { name: "Templates", url: `${SITE}/templates` },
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
        moreTitle={sharing.length > 0 ? `More ${style} templates` : "More templates"}
        sectionStyles={new Set(styleGroups(all ?? []).map((group) => group.style))}
      />
    </>
  );
}
