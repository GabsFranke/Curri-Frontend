import { getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { blogBreadcrumb } from "@/app/[locale]/blog/blogSeo";
import { BLOG_PAGE_SIZE, fetchLocalizedBlogPosts } from "@/lib/blog/blogServer";
import { routing } from "@/i18n/routing";
import { serializeJsonLd } from "@/lib/jobs/jobUtils";
import JsonLdScript from "../JsonLdScript";

interface BlogStructuredDataProps {
  params: Promise<{ locale: string }>;
}

/**
 * schema.org BreadcrumbList (Home > Blog) for the blog's list (`/blog` and
 * its pages), rendered by the root layout outside `RootLayoutClient` so it
 * is in the server HTML. It names the URLs of the language the list is in:
 * the visitor's when the blog has posts in it, else English. `fetchLocalizedBlogPosts`
 * is React-cached, so the first page shares the list page's call.
 */
export default async function BlogStructuredData({ params }: BlogStructuredDataProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pages" });
  let content: string = routing.defaultLocale;
  try {
    content = (await fetchLocalizedBlogPosts(1, BLOG_PAGE_SIZE, locale)).language;
  } catch (error) {
    // The list page shows the failure; the breadcrumb falls back to the English URLs.
    unstable_rethrow(error);
  }
  return <JsonLdScript json={serializeJsonLd(blogBreadcrumb(content, t))} />;
}
