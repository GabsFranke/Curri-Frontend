import { Fragment } from "react";
import { getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { fetchLocalizedBlogPost } from "@/lib/blog/blogServer";
import { serializeJsonLd } from "@/lib/jobs/jobUtils";
import { blogPostBreadcrumb, blogPostPath, blogPostingJsonLd } from "@/app/[locale]/blog/blogSeo";
import { localizedUrl } from "@/lib/i18n/seo";
import JsonLdScript from "../../JsonLdScript";

interface BlogPostStructuredDataProps {
  params: Promise<{ locale: string; slug: string }>;
}

/**
 * schema.org BlogPosting and BreadcrumbList (Home > Blog > the post's
 * title) for `/blog/[slug]`, rendered by the root layout's `@structured`
 * slot, at the URLs of the language the post is shown in. `fetchLocalizedBlogPost` is React-cached, so this shares the post page's
 * backend call. Nothing for an unknown post or a failed read.
 */
export default async function BlogPostStructuredData({ params }: BlogPostStructuredDataProps) {
  const { locale, slug } = await params;

  let found: Awaited<ReturnType<typeof fetchLocalizedBlogPost>>;
  try {
    found = await fetchLocalizedBlogPost(slug, locale);
  } catch (error) {
    // The post page hits the same error and reports it; the JSON-LD is optional.
    unstable_rethrow(error);
    return null;
  }
  if (!found) return null;
  const { post, language } = found;
  const t = await getTranslations({ locale, namespace: "pages" });

  // Post text goes through serializeJsonLd, which escapes every `<`, so it cannot close the tag.
  return (
    <Fragment key={localizedUrl(locale, blogPostPath(post.slug))}>
      <JsonLdScript json={serializeJsonLd(blogPostingJsonLd(post, language))} />
      <JsonLdScript json={serializeJsonLd(blogPostBreadcrumb(post, language, t))} />
    </Fragment>
  );
}
