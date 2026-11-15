import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/i18n/seo';
import { fetchJobSitemapCount } from '@/lib/jobs/publicJobsServer';

// Rebuilt at most hourly, with the job sitemaps of the hour; one built without the backend lists
// the page sitemap only until then.
export const revalidate = 3600;

export default async function robots(): Promise<MetadataRoute.Robots> {
  // 0 when the backend fails: the page sitemap stays.
  const jobSitemaps = await fetchJobSitemapCount();

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/dashboard/',
          '/*/dashboard/',
          '/api/',
          '/auth/',
          '/dev/',
        ],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: [
          '/dashboard/',
          '/*/dashboard/',
          '/api/',
          '/auth/',
          '/dev/',
        ],
      },
      {
        userAgent: 'Googlebot-Image',
        allow: '/',
      },
      {
        userAgent: 'Googlebot-Video',
        allow: '/',
      },
    ],
    // The page sitemap first, then each job sitemap (app/jobs/sitemap.ts): Google reads every
    // Sitemap line, so no sitemap index is needed.
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      ...Array.from({ length: jobSitemaps }, (_, id) => `${SITE_URL}/jobs/sitemap/${id}.xml`),
    ],
  };
}
