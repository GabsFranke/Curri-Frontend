import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import type { BoardFeedResponse } from "@/types/jobs.types";
import { boardHref, isBareBoard, parseBoardUrlState, toBoardFeedQuery } from "@/lib/jobs/boardUrlState";
import { fetchBoardFeed } from "@/lib/jobs/publicJobsServer";
import { logError } from "@/lib/logger";
import PublicJobsView from "./PublicJobsView";
import { BOARD_DESCRIPTION, BOARD_TITLE } from "./boardSeo";
import { SITE_URL, type RawSearchParams } from "./jobsRoutes";

interface JobsPageProps {
  searchParams: Promise<RawSearchParams>;
}

/** The page's search params as `URLSearchParams` (repeated keys kept, in order). */
function toSearchParams(raw: RawSearchParams): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, item);
  }
  return params;
}

/** The root layout's default share image (its `openGraph` is replaced, not merged, by a page's). */
const SHARE_IMAGE = { url: `${SITE_URL}/og-image.png`, width: 1200, height: 630, alt: "Curri - AI-Powered CV Builder" };

export async function generateMetadata({ searchParams }: JobsPageProps): Promise<Metadata> {
  const params = toSearchParams(await searchParams);
  const state = parseBoardUrlState(params);
  const words = state.q.join(", ");
  // The root layout's template adds " | Curri" to the page's title; the cards name the site on their own.
  const title = words ? `${words} jobs` : BOARD_TITLE;
  const description = words
    ? `Browse open ${words} jobs from company job boards and job sites. ` +
      "Filter by remote work, salary and seniority. Sign up free to see how well you match."
    : BOARD_DESCRIPTION;
  // Itself without the open job: a drawer is never its own page.
  const canonical = boardHref({ ...state, feed: { ...state.feed, job: null } });
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { type: "website", siteName: "Curri", url: canonical, title, description, images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE.url] },
    // Only the bare board is indexed; searches, filters, sorts, pages and open jobs are followed, not indexed.
    ...(isBareBoard(params) ? {} : { robots: { index: false, follow: true } }),
  };
}

/**
 * Public job board: the latest jobs, or a visitor's search (`q`, `where`),
 * with the dashboard's filters and sort. The first page is fetched here and
 * shipped with the page, so the cards show with no request from the
 * browser; when that fetch fails or times out, the browser loads it.
 */
export default async function JobsPage({ searchParams }: JobsPageProps) {
  const query = toBoardFeedQuery(parseBoardUrlState(toSearchParams(await searchParams)));

  let data: BoardFeedResponse | null = null;
  try {
    data = await fetchBoardFeed(query);
  } catch (error) {
    unstable_rethrow(error);
    logError("Job board feed failed", error);
  }

  return <PublicJobsView initialFeed={data ? { query, data } : null} />;
}
