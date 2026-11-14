import type { MetadataRoute } from "next";
import { getPublicJobPath } from "@/lib/jobs/jobUtils";
import { fetchJobSitemapCount, fetchJobSitemapUrls } from "@/lib/jobs/publicJobsServer";
import { localizedUrl } from "@/lib/i18n/seo";
import { routing } from "@/i18n/routing";

/**
 * The job sitemaps, `/jobs/sitemap/0.xml` onwards (listed in robots.txt):
 * one per page of the backend's job sitemap, the job pages search engines
 * may index (a source Curri syndicates, the full text, not "May be closed"
 * within a day), each at its posting's last write.
 */

// Regenerated at most hourly. A build without the backend lists no jobs until then; a failed
// regeneration at run time keeps the sitemap last built.
export const revalidate = 3600;

/** One id per backend page; none when the build runs without the backend. */
export async function generateSitemaps(): Promise<Array<{ id: number }>> {
  const sitemaps = await fetchJobSitemapCount({ failOutsideBuild: true });
  return Array.from({ length: sitemaps }, (_, id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const urls = await fetchJobSitemapUrls(Number(await props.id));
  return urls.map(({ source, externalId, lastModified }) => ({
    // One URL per job, the default locale's.
    url: localizedUrl(routing.defaultLocale, getPublicJobPath({ source, jobId: externalId })),
    lastModified,
  }));
}
