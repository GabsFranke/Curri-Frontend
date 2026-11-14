import { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing';
import { fetchBlogSitemapEntries } from '@/lib/blog/blogServer';
import { languageAlternates, localizedUrl } from '@/lib/i18n/seo';
import { fetchAllPublicTemplates } from '@/lib/templates/publicTemplatesServer';
import { blogLanguages } from '@/app/[locale]/blog/blogSeo';

// Regenerated at most hourly, with the blog's posts; one built without the backend lists no
// posts until then.
export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

/**
 * A page's entries: one per locale in `locales` (every live locale unless the page names its own, as
 * the blog and the legal pages do), each listing the others as alternates while there are two or more.
 */
function pageEntries(
  path: string,
  fields: Pick<Entry, 'lastModified' | 'changeFrequency' | 'priority'>,
  locales: readonly string[] = routing.locales,
): Entry[] {
  const languages = languageAlternates(path, locales);
  return locales.map((locale) => ({
    url: localizedUrl(locale, path),
    ...fields,
    ...(languages && { alternates: { languages } }),
  }));
}

/** The pages that exist in the default locale only (the legal pages). */
const DEFAULT_ONLY = [routing.defaultLocale];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // [] and null when the backend fails: the sitemap keeps every static page.
  const [posts, templates] = await Promise.all([fetchBlogSitemapEntries(), fetchAllPublicTemplates()]);
  // The blog's index exists in each language a post does, English always.
  const blogLocales = routing.locales.filter(
    (locale) => locale === routing.defaultLocale || posts.some((post) => blogLanguages(post.languages).includes(locale)),
  );
  const newestUpdate = posts.length > 0 ? Math.max(...posts.map((post) => Date.parse(post.updatedAt))) : null;
  
  return [
    ...pageEntries('/', { lastModified: new Date(), changeFrequency: 'weekly', priority: 1 }),
    ...pageEntries('/pricing', { lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 }),
    ...pageEntries('/features', { lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 }),
    ...pageEntries('/features/resume-builder', { lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 }),
    ...pageEntries('/features/ats-optimization', { lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 }),
    ...pageEntries('/features/career-coaching', { lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 }),
    ...pageEntries('/features/job-search', { lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 }),
    ...pageEntries('/features/application-tracker', { lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 }),
    ...pageEntries('/templates', { lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 }),
    // The public job board's bare page (its searches and filters are not indexed).
    ...pageEntries('/jobs', { lastModified: new Date(), changeFrequency: 'daily', priority: 0.8 }),
    ...pageEntries('/terms', { lastModified: new Date('2026-11-13'), changeFrequency: 'monthly', priority: 0.5 }, DEFAULT_ONLY),
    ...pageEntries('/privacy', { lastModified: new Date('2026-11-13'), changeFrequency: 'monthly', priority: 0.5 }, DEFAULT_ONLY),
    ...pageEntries('/refund', { lastModified: new Date('2026-02-09'), changeFrequency: 'monthly', priority: 0.5 }, DEFAULT_ONLY),
    ...pageEntries('/blog', {
      lastModified: newestUpdate === null ? new Date() : new Date(newestUpdate),
      changeFrequency: 'daily',
      priority: 0.8,
    }, blogLocales),
    ...posts.flatMap((post) =>
      pageEntries(`/blog/${post.slug}`, {
        lastModified: new Date(post.updatedAt),
        changeFrequency: 'monthly',
        priority: 0.7,
      }, blogLanguages(post.languages)),
    ),
    ...(templates ?? []).flatMap((template) =>
      pageEntries(`/templates/${template.key}`, { lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 }),
    ),
  ];
}
