"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SWRConfig, unstable_serialize } from "swr";
import { useUser } from "@auth0/nextjs-auth0";
import { Alert, Box, CircularProgress, Tab, Tabs, Typography } from "@mui/material";
import InsightsIcon from "@mui/icons-material/Insights";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import TravelExploreIcon from "@mui/icons-material/TravelExplore";
import { BoardStatsLine } from "@/components/jobs";
import PublicContainer from "@/components/public/PublicContainer";
import type { EmptyStateProps } from "@/components/ui/EmptyState";
import JobCardActions from "@/components/dashboard/views/jobs-for-you/components/JobCardActions";
import JobFiltersPanel from "@/components/dashboard/views/jobs-for-you/components/JobFiltersPanel";
import JobSearchBar, { barIconButtonSx } from "@/components/dashboard/views/jobs-for-you/components/JobSearchBar";
import JobsResults from "@/components/dashboard/views/jobs-for-you/components/JobsResults";
import LockedFeatureDialog from "@/components/dashboard/views/jobs-for-you/components/LockedFeatureDialog";
import {
  LockedButton,
  LockedIconButton,
  LockedTab,
} from "@/components/dashboard/views/jobs-for-you/components/LockedControls";
import {
  JobsAccessContext,
  type JobsAccess,
  type LockedFeature,
} from "@/components/dashboard/views/jobs-for-you/context/JobsAccessContext";
import { BOARD_JOBS_DATA, JobsDataContext } from "@/components/dashboard/views/jobs-for-you/context/JobsDataContext";
import { useDrawerStack } from "@/components/dashboard/views/jobs-for-you/hooks/useDrawerStack";
import { feedKey } from "@/components/dashboard/views/jobs-for-you/hooks/useJobsFeed";
import { useJobsResults } from "@/components/dashboard/views/jobs-for-you/hooks/useJobsResults";
import { useJobsUrlState } from "@/components/dashboard/views/jobs-for-you/hooks/useJobsUrlState";
import type { AddQueryResult } from "@/components/dashboard/views/jobs-for-you/hooks/useSearchDraft";
import {
  BOARD_SEARCH_KEYS,
  boardHref,
  carryOverPath,
  parseBoardSearch,
  toBoardFeedQuery,
  toBoardFeedState,
  withBoardSearch,
  type BoardSearch,
  type BoardUrlState,
} from "@/lib/jobs/boardUrlState";
import { englishText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";
import {
  MAX_QUERIES,
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  getApiErrorStatus,
  getJobsErrorMessage,
  getPublicJobPath,
  normalizeQuery,
  queryKey,
} from "@/lib/jobs/jobUtils";
import type { BoardFeedResponse, BoardStats, FeedItem, FeedQuery } from "@/types/jobs.types";

/** How often a search that is still looking asks for its page again. */
export const BOARD_POLL_INTERVAL_MS = 5000;
/** How long after its first answer a search keeps asking; then it shows what it has. */
export const BOARD_POLL_LIMIT_MS = 90_000;

/** The board's two messages in English (the page writes them in the site locale). */
export const STILL_LOOKING_MESSAGE = englishText.t("board.stillLooking");
export const TOO_MANY_SEARCHES_MESSAGE = englishText.t("board.tooManySearches");

/** Out of the layout but read by screen readers. */
const visuallyHiddenSx = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

/** A visitor's card and drawer actions: Apply opens the company's site, the rest is locked. */
const renderGuestActions = (item: FeedItem, inDrawer: boolean) => (
  <JobCardActions item={item} primaryApply={inDrawer} />
);

const cardHref = (item: FeedItem) => getPublicJobPath(item.job);

/** The list being polled: its key, whether its last answer was still looking, and whether 90 s are over. */
interface PollWindow {
  list: string;
  pending: boolean;
  over: boolean;
}

export interface PublicJobsViewProps {
  /**
   * The first page the server fetched for the URL (`toBoardFeedQuery`) and
   * its answer, so the cards show with no request from the browser; null
   * when that fetch failed (the browser then loads it).
   */
  initialFeed: { query: FeedQuery; data: BoardFeedResponse } | null;
  /** The board's open jobs and companies, fetched by the server; null or absent leaves the stats line out. */
  stats?: BoardStats | null;
}

/**
 * The public job board (`/jobs`): the Jobs For You view for a visitor. The
 * same search bar, filters, sort, company stacks, cards and job drawer
 * (`JobsResults`, `useJobsResults`, `useDrawerStack`) read the board's routes
 * (`BOARD_JOBS_DATA`), and every feature that needs an account stays in
 * place, locked: it opens a sign-up prompt that names it and carries the
 * board's search into Jobs For You (`LockedFeatureDialog`). Words and
 * Location are edited in the bar and written to the URL by Search; every
 * URL change is shallow (the server page runs only on a full load). Without
 * words the board shows the latest jobs. A search still looking asks again
 * every 5 s for up to 90 s and says so.
 *
 * The board has its own SWR cache, seeded with the server's page, and a
 * page in it shows as it is: the first paint makes no request. Under the
 * h1, on every URL, the stats line says how big the whole board is (the
 * server's stats); the sign-up prompt says it too.
 */
export default function PublicJobsView({ initialFeed, stats = null }: PublicJobsViewProps) {
  // Outside the board's cache: Auth0's profile request is the app's.
  const { user } = useUser();
  const [cache] = useState(
    () => new Map(initialFeed ? [[unstable_serialize(feedKey(initialFeed.query)), { data: initialFeed.data }]] : [])
  );
  const swrConfig = useMemo(() => ({ provider: () => cache }), [cache]);
  return (
    <SWRConfig value={swrConfig}>
      <JobsDataContext.Provider value={BOARD_JOBS_DATA}>
        <JobBoard signedIn={Boolean(user)} stats={stats} />
      </JobsDataContext.Provider>
    </SWRConfig>
  );
}

function JobBoard({ signedIn, stats }: { signedIn: boolean; stats: BoardStats | null }) {
  const text = useJobsText();
  const { t } = text;
  // Read through a ref, so the function the list gets stays the same across renders.
  const textRef = useRef(text);
  textRef.current = text;
  /** A failed board request, in fixed words (never the server's own text). */
  const describeBoardError = useCallback((error: unknown) => {
    const current = textRef.current;
    return getApiErrorStatus(error) === 429
      ? current.t("board.tooManySearches")
      : getJobsErrorMessage(error, current.t("errors.publicSearchUnavailable"), current);
  }, []);
  // One instance for the view: its record of what it wrote drives Back and the drawer's moves.
  const jobsUrl = useJobsUrlState({ shallow: true, extraKeys: BOARD_SEARCH_KEYS });
  const { extra, setExtra, replaceJobIfShowing } = jobsUrl;
  const feedState = useMemo(() => toBoardFeedState(jobsUrl.state), [jobsUrl.state]);
  const url = useMemo(() => ({ ...jobsUrl, state: feedState }), [jobsUrl, feedState]);
  // The URL's search, one value while it is the same (so the list's queries stay the same).
  const searchJson = JSON.stringify(parseBoardSearch({ getAll: (key) => [...(extra[key] ?? [])] }));
  const search = useMemo(() => JSON.parse(searchJson) as BoardSearch, [searchJson]);
  const boardState = useMemo((): BoardUrlState => ({ feed: feedState, ...search }), [feedState, search]);
  const toQuery = useCallback((query: FeedQuery) => withBoardSearch(query, search), [search]);
  /** The page's feed key (the server's, for the URL it rendered). */
  const listId = useMemo(() => JSON.stringify(toBoardFeedQuery(boardState)), [boardState]);

  const [poll, setPoll] = useState<PollWindow | null>(null);
  const polling = poll !== null && poll.list === listId && poll.pending && !poll.over;
  const results = useJobsResults(feedState, {
    toQuery,
    refreshInterval: polling ? BOARD_POLL_INTERVAL_MS : 0,
    // The server's page, and any page seen since, show as they are; a search still looking is polled.
    revalidateIfStale: false,
  });
  const { feed } = results;
  const drawer = useDrawerStack({ job: feedState.job, replaceJobIfShowing, results });

  /** This list's last answer (none while its first one is on its way or failed: the earlier list still shows). */
  const answer = feed.dataIsCurrent ? (feed.data as BoardFeedResponse | undefined) : undefined;
  const searchState = answer?.search;
  const pending = searchState?.pending === true;
  const timedOut = pending && poll?.list === listId && poll.over;

  // A list still looking is asked again until its search is done, or for 90 s from its first such answer.
  useEffect(() => {
    if (!answer) return;
    setPoll((current) => {
      if (current?.list === listId) return current.pending === pending ? current : { ...current, pending };
      return pending ? { list: listId, pending, over: false } : null;
    });
  }, [answer, pending, listId]);
  const pollList = poll && !poll.over ? poll.list : null;
  useEffect(() => {
    if (pollList === null) return;
    const timer = setTimeout(
      () => setPoll((current) => (current?.list === pollList ? { ...current, over: true } : current)),
      BOARD_POLL_LIMIT_MS
    );
    return () => clearTimeout(timer);
  }, [pollList]);

  // "12 jobs found so far" ("12 jobs found" once done), said when a later answer of the same list holds more
  // jobs. A running count: each rise is new text, so a screen reader says every one, even two rises of one job.
  const [announcement, setAnnouncement] = useState("");
  const lastTotalRef = useRef<{ list: string; total: number } | null>(null);
  useEffect(() => {
    if (!answer) return;
    const last = lastTotalRef.current;
    lastTotalRef.current = { list: listId, total: answer.total };
    if (last?.list !== listId) setAnnouncement("");
    else if (answer.total > last.total) {
      setAnnouncement(textRef.current.t(pending ? "board.foundSoFar" : "board.foundCount", { count: answer.total }));
    }
  }, [answer, pending, listId]);

  // The sign-up prompt of a locked feature, with the board's search at the time of the press.
  const [locked, setLocked] = useState<{ feature: LockedFeature; returnTo: string } | null>(null);
  const boardStateRef = useRef(boardState);
  boardStateRef.current = boardState;
  const requestAccess = useCallback(
    (feature: LockedFeature) => setLocked({ feature, returnTo: carryOverPath(boardStateRef.current) }),
    []
  );
  const access = useMemo((): JobsAccess => ({ guest: true, signedIn, requestAccess }), [signedIn, requestAccess]);

  // The bar's words and Location, filled from the URL's search (a search, Back, Forward).
  const [words, setWords] = useState<string[]>(search.q);
  const [locations, setLocations] = useState<string[]>(search.where);
  /** The words as the bar's last edit left them: Search reads the ones its own Add just put there. */
  const wordsRef = useRef(words);
  useEffect(() => {
    wordsRef.current = search.q;
    setWords(search.q);
    setLocations(search.where);
  }, [search]);
  const changeWords = (next: string[]) => {
    wordsRef.current = next;
    setWords(next);
  };
  const addWord = (raw: string): AddQueryResult => {
    const word = normalizeQuery(raw);
    const current = wordsRef.current;
    if (word.length < MIN_QUERY_LENGTH) return "too-short";
    if (word.length > MAX_QUERY_LENGTH) return "too-long";
    if (current.some((item) => queryKey(item) === queryKey(word))) return "duplicate";
    if (current.length >= MAX_QUERIES) return "limit";
    changeWords([...current, word]);
    return "added";
  };
  const removeWord = (word: string) =>
    changeWords(wordsRef.current.filter((item) => queryKey(item) !== queryKey(word)));
  // Page 1 of the new search, with the filters and sort kept.
  const runSearch = () => setExtra({ q: wordsRef.current, where: locations.length > 0 ? [locations.join(",")] : [] });

  // Job sites that failed or did not answer in time (rate limits, quotas) are for our logs: the list shows what came.
  const stillLooking = pending && !timedOut;

  let emptyAll: EmptyStateProps;
  if (stillLooking) {
    emptyAll = {
      icon: <TravelExploreIcon />,
      title: t("board.searchingTitle"),
      description: t("board.searchingDescription"),
    };
  } else if (searchState?.unavailable) {
    emptyAll = {
      icon: <SearchOffIcon />,
      title: t("board.unavailableTitle"),
      description: t("errors.publicSearchUnavailable"),
    };
  } else if (search.q.length > 0) {
    emptyAll = {
      icon: <SearchOffIcon />,
      title: t("board.noJobsTitle"),
      description: t("board.noJobsDescription"),
    };
  } else {
    emptyAll = {
      icon: <TravelExploreIcon />,
      title: t("board.noJobsYetTitle"),
      description: t("board.noJobsYetDescription"),
    };
  }

  const pageHref = (page: number) => boardHref({ ...boardState, feed: { ...feedState, page, job: null } });
  const heading = search.q.length > 0 ? t("board.heading", { words: search.q.join(", ") }) : t("board.latestJobs");

  return (
    <JobsAccessContext.Provider value={access}>
      <JobsResults
        url={url}
        results={results}
        drawerJob={drawer.drawerJob}
        drawerFallback={drawer.drawerFallback}
        renderActions={renderGuestActions}
        scoreAction={
          <LockedButton feature="score" variant="contained" icon={<InsightsIcon />}>
            {t("board.scoreJobs")}
          </LockedButton>
        }
        emptyAll={emptyAll}
        cardHref={cardHref}
        pageHref={pageHref}
        describeError={describeBoardError}
        stackBar={drawer.renderStackBar()}
      >
        {({ list, overlays, filters }) => (
          // The filters panel opens on the left of the page, under the navbar.
          <JobFiltersPanel {...filters}>
            <PublicContainer sx={{ py: { xs: 3, md: 5 } }}>
              <Box sx={{ mb: 2 }}>
                <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 1, overflowWrap: "anywhere" }}>
                  {heading}
                </Typography>
                {/* About the whole board, whatever the search. */}
                <BoardStatsLine stats={stats} sx={{ mb: 0.5 }} />
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {t("board.intro")}
                </Typography>
              </Box>

              <Tabs
                value="jobs"
                // Saved searches need an account: its panel never opens.
                onChange={(_event, next: string) => {
                  if (next === "searches") requestAccess("savedSearches");
                }}
                variant="scrollable"
                aria-label={t("board.sectionsLabel")}
                sx={{ borderBottom: 1, borderColor: "divider" }}
              >
                <Tab value="jobs" label={t("board.tabJobs")} id="board-tab-jobs" aria-controls="board-tabpanel-jobs" />
                <LockedTab value="searches" label={t("board.tabSavedSearches")} feature="savedSearches" sx={{ minHeight: 48 }} />
              </Tabs>

              {/* Two blocks, search and results, as in Jobs For You. */}
              <Box
                role="tabpanel"
                id="board-tabpanel-jobs"
                aria-labelledby="board-tab-jobs"
                sx={{ pt: 3, display: "flex", flexDirection: "column", gap: 3 }}
              >
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <JobSearchBar
                    queries={words}
                    onAdd={addWord}
                    onRemove={removeWord}
                    locations={locations}
                    onLocationsChange={setLocations}
                    locationRequired={false}
                    wordsRequired={false}
                    onSearch={runSearch}
                    searching={feed.isLoading}
                    saveAction={
                      <LockedButton feature="savedSearches" variant="text" size="small" icon={<SaveOutlinedIcon />}>
                        {t("board.saveSearch")}
                      </LockedButton>
                    }
                    autoScore={
                      <LockedIconButton
                        feature="autoScore"
                        label={t("board.autoScore")}
                        icon={<InsightsIcon fontSize="inherit" />}
                        sx={barIconButtonSx}
                      />
                    }
                  />
                  {stillLooking && (
                    <Alert severity="info" role="status" icon={<CircularProgress size={18} aria-hidden />}>
                      {t("board.stillLooking")}
                    </Alert>
                  )}
                  <Box role="status" sx={visuallyHiddenSx}>
                    {announcement}
                  </Box>
                </Box>
                {/* The outline's level between the page's h1 and the cards' h3 titles; out of the layout. */}
                <Typography component="h2" sx={visuallyHiddenSx}>
                  {t("board.jobListings")}
                </Typography>
                {list}
              </Box>
              {overlays}
              <LockedFeatureDialog
                feature={locked?.feature ?? null}
                returnTo={locked?.returnTo ?? ""}
                signedIn={signedIn}
                stats={stats}
                onClose={() => setLocked(null)}
              />
            </PublicContainer>
          </JobFiltersPanel>
        )}
      </JobsResults>
    </JobsAccessContext.Provider>
  );
}
