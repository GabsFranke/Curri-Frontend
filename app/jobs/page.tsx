import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import type { PublicJobSearchResponse } from "@/types/jobs.types";
import { PublicJobsRequestError, fetchPublicJobs } from "@/lib/jobs/publicJobsServer";
import { logError } from "@/lib/logger";
import PublicJobsClient from "./PublicJobsClient";
import { buildJobsHref, parseJobsSearchParams, type RawSearchParams } from "./jobsRoutes";

interface JobsPageProps {
  searchParams: Promise<RawSearchParams>;
}

export async function generateMetadata({ searchParams }: JobsPageProps): Promise<Metadata> {
  const { q, page, remote, source } = parseJobsSearchParams(await searchParams);
  // Only the bare board is indexed; keyword, filter and later pages are followed but not indexed.
  const indexable = !q && remote === undefined && !source && page === 1;
  return {
    title: q ? `${q} jobs` : "Job board",
    description: q
      ? `Browse open ${q} jobs and apply on the employer's site. Sign up free to see how your profile matches each role.`
      : "Search open jobs by title, skill or company. Sign up free to see how your profile matches each role.",
    alternates: { canonical: buildJobsHref({ q }) },
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
  };
}

function toFriendlyError(error: unknown): string {
  if (error instanceof PublicJobsRequestError) {
    if (error.status === 429) {
      return "Too many searches right now. Please wait a minute and try again.";
    }
    if (error.status === 400) {
      return "That search could not be run. Try different keywords or clear the filters.";
    }
  }
  return "Job search is temporarily unavailable. Please try again in a few minutes.";
}

/** Public job board: server-fetched search results, rendered by `PublicJobsClient`. */
export default async function JobsPage({ searchParams }: JobsPageProps) {
  const search = parseJobsSearchParams(await searchParams);

  let data: PublicJobSearchResponse | null = null;
  let errorMessage: string | undefined;
  try {
    data = await fetchPublicJobs({
      q: search.q,
      page: search.page,
      remote: search.remote,
      source: search.source,
    });
  } catch (error) {
    unstable_rethrow(error);
    logError("Public job search failed", error);
    errorMessage = toFriendlyError(error);
  }

  return <PublicJobsClient search={search} data={data} errorMessage={errorMessage} />;
}
