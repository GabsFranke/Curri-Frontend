import { Fragment } from "react";
import { getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import type { BlogPost } from "@/types/blog.types";
import { fetchBlogPost } from "@/lib/blog/blogServer";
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
 * slot. `fetchBlogPost` is React-cached, so this shares the post page's
 * backend call. Nothing for an unknown post or a failed read.
 */
export default async function BlogPostStructuredData({ params }: BlogPostStructuredDataProps) {
  const { locale, slug } = await params;

  let post: BlogPost | null;
  try {
    post = await fetchBlogPost(slug);
  } catch (error) {
    // The post page hits the same error and reports it; the JSON-LD is optional.
    unstable_rethrow(error);
    return null;
  }
  if (!post) return null;
  const t = await getTranslations({ locale, namespace: "pages" });

  // Post text goes through serializeJsonLd, which escapes every `<`, so it cannot close the tag.
  return (
    <Fragment key={localizedUrl(locale, blogPostPath(post.slug))}>
      <JsonLdScript json={serializeJsonLd(blogPostingJsonLd(post, locale))} />
      <JsonLdScript json={serializeJsonLd(blogPostBreadcrumb(post, locale, t))} />
    </Fragment>
  );
}
