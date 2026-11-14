import { useLocale, useTranslations } from "next-intl";
import { blogBreadcrumb } from "@/app/[locale]/blog/blogSeo";
import { serializeJsonLd } from "@/lib/jobs/jobUtils";
import JsonLdScript from "../JsonLdScript";

/**
 * schema.org BreadcrumbList (Home > Blog) for the blog's list (`/blog` and
 * its pages), rendered by the root layout outside `RootLayoutClient` so it
 * is in the server HTML.
 */
export default function BlogStructuredData() {
  const locale = useLocale();
  const t = useTranslations("pages");
  return <JsonLdScript json={serializeJsonLd(blogBreadcrumb(locale, t))} />;
}
