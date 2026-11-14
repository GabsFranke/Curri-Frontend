import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { BoardFeedResponse, FeedQuery } from "@/types/jobs.types";
import { boardHref, isBareBoard, parseBoardUrlState, toBoardFeedQuery } from "@/lib/jobs/boardUrlState";
import { fetchBoardFeed, fetchBoardStats } from "@/lib/jobs/publicJobsServer";
import { logError } from "@/lib/logger";
import PublicJobsView from "./PublicJobsView";
import { boardDescription, boardDescriptionWithStats, boardTitle } from "./boardSeo";
import { SITE_URL, languageAlternates, localePath, pageOgLocale } from "@/lib/i18n/seo";
import type { RawSearchParams } from "./jobsRoutes";

interface JobsPageProps {
  params: Promise<{ locale: string }>;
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
const shareImage = (alt: string) => ({ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630, alt });

export async function generateMetadata({ params: routeParams, searchParams }: JobsPageProps): Promise<Metadata> {
  const { locale } = await routeParams;
  const t = await getTranslations({ locale, namespace: "jobs" });
  const text = { t, locale };
  const params = toSearchParams(await searchParams);
  const state = parseBoardUrlState(params);
  const words = state.q.join(", ");
  // The root layout's template adds " | Curri" to the page's title; the cards name the site on their own.
  const title = words ? t("board.searchTitle", { words }) : boardTitle(text);
  const bare = isBareBoard(params);
  // The bare board names its size when the stats load; every other URL keeps its words.
  const stats = bare ? await fetchBoardStats() : null;
  const description = words
    ? t("board.searchDescription", { words })
    : stats
      ? boardDescriptionWithStats(stats, text)
      : boardDescription(text);
  const image = shareImage(t("board.shareImageAlt"));
  // Itself without the open job: a drawer is never its own page.
  const path = boardHref({ ...state, feed: { ...state.feed, job: null } });
  const canonical = localePath(locale, path);
  const languages = languageAlternates(path);
  return {
    title,
    description,
    alternates: { canonical, ...(languages && { languages }) },
    openGraph: {
      type: "website",
      siteName: "Curri",
      ...pageOgLocale(locale),
      url: canonical,
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
    // Only the bare board is indexed; searches, filters, sorts, pages and open jobs are followed, not indexed.
    ...(bare ? {} : { robots: { index: false, follow: true } }),
  };
}

/** The board's first page, or null when it failed (logged; the browser then loads it). */
async function loadFirstPage(query: FeedQuery): Promise<BoardFeedResponse | null> {
  try {
    return await fetchBoardFeed(query);
  } catch (error) {
    unstable_rethrow(error);
    logError("Job board feed failed", error);
    return null;
  }
}

/**
 * Public job board: the latest jobs, or a visitor's search (`q`, `where`),
 * with the dashboard's filters and sort. The first page and the board's
 * stats are fetched here and shipped with the page, so the cards and the
 * stats line show with no request from the browser; when the page's fetch
 * fails or times out, the browser loads it, and without stats the line is
 * left out.
 */
export default async function JobsPage({ searchParams }: JobsPageProps) {
  const query = toBoardFeedQuery(parseBoardUrlState(toSearchParams(await searchParams)));
  const [data, stats] = await Promise.all([loadFirstPage(query), fetchBoardStats()]);

  return <PublicJobsView initialFeed={data ? { query, data } : null} stats={stats} />;
}
