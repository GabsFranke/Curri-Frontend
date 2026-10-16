"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { unstable_serialize, useSWRConfig } from "swr";
import { Alert, Box, Button, CircularProgress, Tab, Tabs, Typography } from "@mui/material";
import type { AlertColor } from "@mui/material";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import TravelExploreIcon from "@mui/icons-material/TravelExplore";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import {
  EmptyState,
  JobCard,
  JobCardGrid,
  JobCardStack,
  JobListAttribution,
  JobStackBar,
  JobStateChips,
  Pagination,
} from "@/components/jobs";
import JobsDialog from "@/components/jobs/JobsDialog";
import Toast, { TOAST_DURATION_MS } from "@/components/common/Toast";
import type { EmptyStateProps } from "@/components/jobs";
import { useSnackbar } from "@/hooks/useSnackbar";
import { toFeedFilterQuery, toFeedQuery, type JobsTab } from "@/lib/jobs/feedUrlState";
import {
  clearFiltersInView,
  describeFiltersInView,
  normalizeFilters,
  type FilterCategoryId,
} from "@/lib/jobs/jobFilters";
import {
  ACCOUNT_NOT_FOUND_MESSAGE,
  JOB_NOT_FOUND_MESSAGE,
  LOCATION_REQUIRED_MESSAGE,
  getApiErrorStatus,
  SHORT_DESCRIPTION_NOT_SCORED_NOTE,
  getJobsErrorCode,
  getJobsErrorMessage,
  parseInsufficientFunds,
  scoreNotice,
  type InsufficientFundsInfo,
} from "@/lib/jobs/jobUtils";
import { formatCurrency } from "@/lib/formatters";
import { useBillingStore } from "@/store/billingStore";
import { bottomNavHeight } from "@/styles/theme";
import type {
  FeedItem,
  JobState,
  MatchRun,
  PutScoreSettingsRequest,
  SavedJobSearch,
  ScoreSelection,
  SearchRun,
  StartSearchRunRequest,
} from "@/types/jobs.types";
import ActionBar from "./jobs-for-you/components/ActionBar";
import ApplyPanel from "./jobs-for-you/components/ApplyPanel";
import AutoScoreControl from "./jobs-for-you/components/AutoScoreControl";
import FirstTimeCTA, { NO_PROFILE_SEARCHES_MESSAGE, describeBuildError } from "./jobs-for-you/components/FirstTimeCTA";
import { InsufficientFundsToast } from "./jobs-for-you/components/InsufficientFundsAlert";
import JobCardActions from "./jobs-for-you/components/JobCardActions";
import JobDetailDrawer from "./jobs-for-you/components/JobDetailDrawer";
import JobFilterBar from "./jobs-for-you/components/JobFilterBar";
import JobFiltersDialog from "./jobs-for-you/components/JobFiltersDialog";
import JobSearchBar from "./jobs-for-you/components/JobSearchBar";
import PostingDescriptionDialog from "./jobs-for-you/components/PostingDescriptionDialog";
import RunProgressBanner, {
  getFreeMatchNotice,
  opensScoreDialog,
  type RemainingSelection,
} from "./jobs-for-you/components/RunProgressBanner";
import SaveSearchButton, { type SaveSearchButtonProps } from "./jobs-for-you/components/SaveSearchButton";
import SavedSearchesTab from "./jobs-for-you/components/SavedSearchesTab";
import ScoreMatchesButton from "./jobs-for-you/components/ScoreMatchesButton";
import ScoreMatchesDialog, { type ScoreChoices } from "./jobs-for-you/components/ScoreMatchesDialog";
import StackBatchLoader from "./jobs-for-you/components/StackBatchLoader";
import StatusViewTabs, { statusViewTabId } from "./jobs-for-you/components/StatusViewTabs";
import { useApplyQuestions } from "./jobs-for-you/hooks/useApplyQuestions";
import { useCardScoring } from "./jobs-for-you/hooks/useCardScoring";
import { useFeedStacks } from "./jobs-for-you/hooks/useFeedStacks";
import { feedKey, revalidateFeeds, useFeedFacets, useJobsFeed } from "./jobs-for-you/hooks/useJobsFeed";
import { useJobStateActions } from "./jobs-for-you/hooks/useJobStateActions";
import { useJobsUrlState } from "./jobs-for-you/hooks/useJobsUrlState";
import { MATCH_RUN_ACTIVE_KEY, useMatchRuns, type StartMatchRunOptions } from "./jobs-for-you/hooks/useMatchRuns";
import { usePostingDescription } from "./jobs-for-you/hooks/usePostingDescription";
import { isPostingKey, postingDetailKey } from "./jobs-for-you/hooks/usePostingDetail";
import { useSavedSearches } from "./jobs-for-you/hooks/useSavedSearches";
import { useScoreSettings } from "./jobs-for-you/hooks/useScoreSettings";
import { useSearchDraft, type BuildQueriesOutcome } from "./jobs-for-you/hooks/useSearchDraft";
import { useSearchRun } from "./jobs-for-you/hooks/useSearchRun";
import { useSearchStatus } from "./jobs-for-you/hooks/useSearchStatus";

/** v1 browser-only visit state, replaced by the server `seenAt` and `isNew` (D11). */
const LEGACY_STORAGE_KEYS = ["curri.jobs.seen", "curri.jobs.lastVisitAt"];

/** No cards on screen (another tab, or the first visit). */
const NO_CARDS: FeedItem[] = [];

/** Id of the job list, controlled by the status view tabs. */
const FEED_LIST_ID = "jobs-feed-list";

/** The controls focus can move to in a card's cell. */
const FOCUSABLE = "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";

/** Why the drawer's stack arrows wait: moving would lose the open question about the job shown. */
const DRAWER_STACK_LOCKED = 'Answer "Did you apply?" first';

interface Notice {
  severity: AlertColor;
  message: string;
}

/**
 * Moves made in the drawer's stack bar that the URL may not show yet (the
 * router commits a navigation later): the jobs asked for, in order, and how
 * many of them the URL has shown since.
 */
interface DrawerMoves {
  asked: string[];
  shown: number;
}

/** The stack the drawer's bar shows, kept while the drawer is open (see `drawerStack`). */
interface DrawerStack {
  key: string;
  company: string;
  items: FeedItem[];
}

/** Adds to or removes from a set held in state; the same set when nothing changes. */
const toggled = (current: ReadonlySet<string>, id: string, on: boolean): ReadonlySet<string> => {
  if (current.has(id) === on) return current;
  const next = new Set(current);
  if (on) next.add(id);
  else next.delete(id);
  return next;
};

/**
 * The jobs of `kept` in their order (each as `live` has it now, or as kept
 * when it left `live` and `stays`), then the jobs of `live` it did not have.
 */
function withKeptJobs(kept: readonly FeedItem[], live: readonly FeedItem[], stays: (postingId: string) => boolean) {
  const liveById = new Map(live.map((item) => [item.postingId, item]));
  const placed = new Set<string>();
  const items: FeedItem[] = [];
  for (const item of kept) {
    const now = liveById.get(item.postingId);
    if (!now && !stays(item.postingId)) continue;
    items.push(now ?? item);
    placed.add(item.postingId);
  }
  for (const item of live) if (!placed.has(item.postingId)) items.push(item);
  return items;
}

interface FiltersDialogState {
  /** Category shown when it opens (a chip's category); the overview otherwise. */
  category?: FilterCategoryId;
}

interface ScoreDialogState {
  /** Bumped by every request; the dialog is keyed by it, so a request made while it is open remounts it. */
  seq: number;
  /** Fixed jobs (one job, the free match's); unused with `choices`. */
  postingIds: string[];
  /** The toolbar's choice of jobs (this page, the filters, the top N). */
  choices?: ScoreChoices;
  notice?: string;
}

const tabId = (tab: JobsTab) => `jobs-tab-${tab}`;
const panelId = (tab: JobsTab) => `jobs-tabpanel-${tab}`;

function TabPanel({ tab, current, children }: { tab: JobsTab; current: JobsTab; children: React.ReactNode }) {
  if (tab !== current) return null;
  return (
    <Box role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)} sx={{ pt: 3 }}>
      {children}
    </Box>
  );
}

/**
 * Jobs For You: the user's persistent job inbox (v2).
 *
 * Loading the page only reads the database (status, draft, feed, the latest
 * search run, the active match runs and the auto-score settings); providers
 * are called only by a search run the user starts. Tab, status view,
 * filters, sort, page and the detail drawer live in the URL, and filters and
 * sort are mirrored into the server-side search draft (the URL wins). Runs
 * started before an F5 are resumed and polled. A search needs a Location (the
 * countries the user can work from, autosaved with the draft). The search
 * bar holds the auto-score toggle and its options (the only place to change
 * them; "Change" in a search summary opens them there). First visit:
 * `FirstTimeCTA` previews the profile-built searches and starts one search
 * run that also starts the free match on the server.
 */
export default function JobsForYouView() {
  const {
    state,
    setFilters,
    setSort,
    setView,
    setTab,
    setPage,
    openJob,
    closeJob,
    closeJobIfShowing,
    replaceJobIfShowing,
  } = useJobsUrlState();
  const [drawerMoves, setDrawerMoves] = useState<DrawerMoves | null>(null);
  /**
   * The job the drawer shows: the last one its stack bar asked for until the
   * URL has shown every move (so a quick second press builds on the first,
   * and nothing opened meanwhile closes when the URL catches up), else the
   * URL's.
   */
  const drawerJob = drawerMoves && state.job !== null ? drawerMoves.asked[drawerMoves.asked.length - 1] : state.job;
  useEffect(() => {
    setDrawerMoves((moves) => {
      if (!moves) return moves;
      // The URL shows one of the moves still on their way: those up to it are done.
      const at = state.job === null ? -1 : moves.asked.indexOf(state.job, moves.shown);
      if (at === -1) return null; // Closed, or another job opened some other way.
      return at + 1 === moves.asked.length ? null : { ...moves, shown: at + 1 };
    });
  }, [state.job]);
  const { status, error: statusError, refresh: refreshStatus } = useSearchStatus();
  const draft = useSearchDraft();
  const { markSeen, hide, unhide, toggleSave, applyState } = useJobStateActions();
  const savedSearches = useSavedSearches({ flush: draft.flush });
  const scoreSettings = useScoreSettings();
  const { cache, mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();

  const [ctaDismissed, setCtaDismissed] = useState(false);
  /** Why the first-visit build failed; null while it did not. */
  const [buildError, setBuildError] = useState<unknown>(null);
  /** "Build from my profile" was refused for the balance (402): a toast with the top-up action. */
  const [buildFunds, setBuildFunds] = useState<InsufficientFundsInfo | null>(null);
  /** Why "Build from my profile" failed otherwise (busy, the AI model down, ...): a toast with Try again. */
  const [inboxBuildError, setInboxBuildError] = useState<unknown>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  /** The draft save failure whose toast was closed: a later failure (a new error) shows again. */
  const [dismissedSaveError, setDismissedSaveError] = useState<unknown>(null);
  /**
   * The list's failure toast was closed. Kept while the list keeps failing:
   * SWR retries and revalidates on focus, each failure a new error.
   */
  const [feedErrorDismissed, setFeedErrorDismissed] = useState(false);
  const [searchSummary, setSearchSummary] = useState<SearchRun | null>(null);
  /** Filters were active when the summary was set: read once, so a later filter change does not rewrite it. */
  const [summaryFiltered, setSummaryFiltered] = useState(false);
  /** A paid queued run whose Cancel asks for a confirmation. */
  const [cancelTarget, setCancelTarget] = useState<MatchRun | null>(null);
  const [cancellingRunIds, setCancellingRunIds] = useState<ReadonlySet<string>>(() => new Set());
  /** The confirmation keeps its title while it fades out. */
  const shownCancelTargetRef = useRef<MatchRun | null>(null);
  if (cancelTarget) shownCancelTargetRef.current = cancelTarget;
  const shownCancelTarget = cancelTarget ?? shownCancelTargetRef.current;
  const [scoreDialog, setScoreDialog] = useState<ScoreDialogState | null>(null);
  /** Read by the search's onFinished: a dialog the user opened is never replaced by one that opens by itself. */
  const scoreDialogRef = useRef(scoreDialog);
  scoreDialogRef.current = scoreDialog;
  /** The free match notice of the search summary is in the score dialog that opened with it. */
  const [summaryFreeMatchInDialog, setSummaryFreeMatchInDialog] = useState<boolean | undefined>(undefined);
  /** The toolbar's "Score jobs": where focus goes once a cancelled run's row is gone. */
  const scoreJobsButtonRef = useRef<HTMLButtonElement | null>(null);
  /** The progress area: where that focus goes without the toolbar (the first visit). */
  const progressAreaRef = useRef<HTMLDivElement | null>(null);
  /**
   * A cancel moves focus once it succeeded and its confirmation (a paid
   * run's) has closed, so focus never lands while the page is hidden.
   */
  const cancelFocusRef = useRef({ succeeded: false, confirming: false });
  const [undoItem, setUndoItem] = useState<FeedItem | null>(null);
  /** Jobs the drawer showed (so marked seen). */
  const [seenInDrawer, setSeenInDrawer] = useState<ReadonlySet<string>>(() => new Set());
  /** Jobs hidden in this visit and not unhidden since, and jobs marked applied: see `drawerStack`. */
  const [hiddenHere, setHiddenHere] = useState<ReadonlySet<string>>(() => new Set());
  const [appliedHere, setAppliedHere] = useState<ReadonlySet<string>>(() => new Set());
  /** A card hidden in a stacked list: focus moves once its stack shows another job, or is gone. */
  const hideFocusRef = useRef<{ postingId: string; key: string; cell: number } | null>(null);
  /** The list's area, where that focus is found. */
  const feedListRef = useRef<HTMLDivElement | null>(null);
  const [filtersDialog, setFiltersDialog] = useState<FiltersDialogState | null>(null);
  /** The filters dialog is open or still closing (its counts stay until it is gone). */
  const [filtersShown, setFiltersShown] = useState(false);
  /** A saved search is being applied and started (`runSavedSearch`). */
  const [applying, setApplying] = useState(false);
  /** The auto-score options (opened from their caret in the search bar, or by Change elsewhere). */
  const [autoScoreOpen, setAutoScoreOpen] = useState(false);
  /** A "Change" that opened the auto-score options (it gets the focus back); null for the caret. */
  const [autoScoreOpener, setAutoScoreOpener] = useState<HTMLElement | null>(null);
  /** The auto-score control in the search bar: its options open next to it. */
  const autoScoreAnchorRef = useRef<HTMLElement | null>(null);
  const applyingRef = useRef(false);

  useEffect(() => {
    try {
      for (const key of LEGACY_STORAGE_KEYS) window.localStorage.removeItem(key);
    } catch {
      // Storage can be unavailable (private mode, blocked cookies): nothing to clean then.
    }
  }, []);

  // The All view comes stacked by company: a page of stacks, each where its best job falls under the sort.
  const feedQuery = useMemo(() => {
    const query = toFeedQuery(state);
    return state.view === "all" ? { ...query, stack: true } : query;
  }, [state]);
  const feed = useJobsFeed(state.tab === "jobs" ? feedQuery : null);
  /** The All view's list, which a stack loads the rest of its jobs from. */
  const stackList = useMemo(
    () => ({ view: "all" as const, sort: state.sort, ...toFeedFilterQuery(state.filters) }),
    [state.sort, state.filters]
  );
  /** Names the list in each stack's `shownKey`: a › press made in another list never moves this one. */
  const stackListId = useMemo(() => JSON.stringify(stackList), [stackList]);
  const feedStacks = useFeedStacks(feed.data, stackList);
  const { stacks, showInstead } = feedStacks;
  /** Every job loaded: the page's, and the batches its stacks loaded. */
  const items = feedStacks.items;
  /** The jobs whose cards are on screen: the job each stack shows, or the whole page. */
  const cardItems = useMemo(() => (stacks ? stacks.map((stack) => stack.items[stack.index]) : items), [stacks, items]);
  // A closed list failure toast shows again once the list loaded, or for another list.
  const feedFailing = Boolean(feed.error);
  useEffect(() => {
    if (!feedFailing) setFeedErrorDismissed(false);
  }, [feedFailing]);
  useEffect(() => {
    setFeedErrorDismissed(false);
  }, [feedQuery]);
  // "Hide viewed" and "Hide applied" do nothing outside All, so they do not make a list "filtered".
  const hasFilters = describeFiltersInView(state.filters, state.view).length > 0;
  // Facets load only while the filters dialog is shown.
  const { facets } = useFeedFacets(filtersShown ? state.view : null);

  const revalidateDetails = useCallback(() => mutate((key) => isPostingKey(key)), [mutate]);

  /** The jobs on screen, for the titles a run summary names. */
  const itemsRef = useRef<FeedItem[]>([]);

  /** Opens the score dialog on `postingIds`. */
  const openScoreDialog = useCallback((postingIds: string[], dialogNotice?: string) => {
    setScoreDialog((current) => ({
      seq: (current?.seq ?? 0) + 1,
      postingIds,
      notice: dialogNotice,
    }));
  }, []);

  const matchRuns = useMatchRuns({
    onProgress: () => {
      // Every couple of seconds while a run scores: the stacks' loaded batches wait for the run's end.
      void revalidateFeeds(mutate, { stackBatches: false });
      void revalidateDetails();
    },
    onFinished: (run: MatchRun) => {
      void revalidateFeeds(mutate);
      void revalidateDetails();
      void refreshStatus();
      if (!run.free) void useBillingStore.getState().fetchBalance();
    },
  });
  const { adopt: adoptMatchRun, follow: followMatchRun } = matchRuns;

  /** A job's own Score: queued at once, followed in the queue like any run. */
  const cardScoring = useCardScoring({ onQueued: (response) => followMatchRun(response.run) });
  const { score: scoreCard, isRequesting: isScoreRequesting, errorOf: scoreErrorOf, clearResolved } = cardScoring;

  const searchRun = useSearchRun({
    flush: draft.flush,
    onFinished: (run: SearchRun) => {
      void revalidateFeeds(mutate);
      void refreshStatus();
      void draft.refresh();
      setSearchSummary(run);
      setSummaryFiltered(hasFilters);
      setSummaryFreeMatchInDialog(undefined);
      const freeMatch = run.freeMatch;
      if (freeMatch?.status === "started" && freeMatch.matchRunId) {
        // Follow it by id, so a fast (all cached) free run still reports its summary (V12).
        adoptMatchRun(freeMatch.matchRunId);
      } else if (freeMatch && opensScoreDialog(freeMatch, run.autoScore)) {
        if (scoreDialogRef.current) {
          // A score dialog is open (maybe starting): it stays, and the summary says why the free match did not start.
          setSummaryFreeMatchInDialog(false);
        } else {
          // Never a silent charge: the dialog shows the estimate and waits for a confirmation.
          openScoreDialog(freeMatch.postingIds, getFreeMatchNotice(freeMatch.reason));
          setSummaryFreeMatchInDialog(true);
        }
      }
      // The run auto-score queued, followed by id too (it may end before the next list).
      if (run.autoScore?.status === "queued" && run.autoScore.matchRunId) adoptMatchRun(run.autoScore.matchRunId);
    },
  });

  const isFirstTime = Boolean(status && !status.hasPreviousSearch && !status.freeMatchUsed && !ctaDismissed);
  const draftLoaded = draft.draft !== undefined;
  const draftRef = useRef(draft.draft);
  draftRef.current = draft.draft;

  // "Build from my profile" only fills an empty list: once the list has searches (typed meanwhile or since),
  // its failure and its top-up alert no longer apply, and their Try again would build nothing.
  const hasQueries = draft.queries.length > 0;
  useEffect(() => {
    if (!hasQueries) return;
    setInboxBuildError(null);
    setBuildFunds(null);
  }, [hasQueries, inboxBuildError, buildFunds]);

  // First visit: seed the empty draft from the profile once (free; the server
  // caches the AI queries, so an F5 makes no LLM call).
  const { build } = draft;
  const buildRequestedRef = useRef(false);

  /**
   * Names what a paid build cost (a free or cached one says nothing):
   * "Added 3 searches (charged $0.04)", counting the built searches that
   * ended up in the draft (searches typed meanwhile come first, and the list
   * holds 10). True when it said something.
   */
  const announceBuildCharge = useCallback(
    (response: BuildQueriesOutcome): boolean => {
      const costCents = response.charge?.costCents ?? 0;
      if (!(costCents > 0)) return false;
      const added = response.addedQueries;
      const charged = `charged ${formatCurrency(costCents)}`;
      if (added > 0) showSnackbar(`Added ${added} ${added === 1 ? "search" : "searches"} (${charged})`, "success");
      else showSnackbar(`No searches could be built from your profile this time (${charged})`, "info");
      return true;
    },
    [showSnackbar]
  );

  const buildPreview = useCallback(() => {
    setBuildError(null);
    build("seed")
      .then((response) => {
        announceBuildCharge(response);
      })
      .catch((err: unknown) => setBuildError(err));
  }, [build, announceBuildCharge]);
  useEffect(() => {
    if (!isFirstTime || !draftLoaded || buildRequestedRef.current) return;
    buildRequestedRef.current = true;
    if ((draftRef.current?.queries.length ?? 0) === 0) buildPreview();
  }, [isFirstTime, draftLoaded, buildPreview]);

  // URL and draft: once the draft loads, a URL without filters and sort takes
  // the draft's; afterwards the URL wins and every change is mirrored into the
  // draft (debounced PUT), so a saved search captures what is on screen.
  // Stored filters are normalized first (a legacy `matchTier` becomes
  // `matchTiers`; `sources` has no URL key, so mirroring drops it).
  const { setFiltersAndSort } = draft;
  const urlSeededRef = useRef(false);
  useEffect(() => {
    const current = draftRef.current;
    if (!draftLoaded || !current) return;
    if (!urlSeededRef.current) {
      urlSeededRef.current = true;
      if (state.sort === "found" && Object.keys(state.filters).length === 0) {
        setFilters(normalizeFilters(current.filters));
        setSort(current.sort);
        return;
      }
    }
    setFiltersAndSort(state.filters, state.sort);
  }, [draftLoaded, state.filters, state.sort, setFilters, setSort, setFiltersAndSort]);

  /**
   * Starts a search run of the draft. While the free match is available, every
   * run asks the server to start it on the top results (`autoFreeMatch`); the
   * server never turns it into a paid match. `savedSearch`: the draft was just
   * replaced by a saved search, so a run already going on is not its run.
   */
  const startSearch = async (options: StartSearchRunRequest = {}, savedSearch = false) => {
    setNotice(null);
    setSearchSummary(null);
    try {
      await searchRun.start(status?.freeMatchAvailable ? { ...options, autoFreeMatch: true } : options);
    } catch (err) {
      const code = getJobsErrorCode(err);
      setNotice({
        severity: code === "SEARCH_IN_PROGRESS" || code === "LOCATION_REQUIRED" ? "info" : "error",
        message:
          savedSearch && code === "SEARCH_IN_PROGRESS"
            ? "Another search is already running. Run this saved search again when it finishes."
            : getJobsErrorMessage(err, "Could not start the search. Please try again."),
      });
    }
  };

  const handleSuggest = () => draft.suggest();

  const { save: saveSettings } = scoreSettings;
  const saveScoreSettings = useCallback(
    async (patch: PutScoreSettingsRequest) => {
      const saved = await saveSettings(patch);
      // Turning auto-score off cancelled the queued paid auto runs: the queue says so.
      if (saved && saved.cancelledRunIds.length > 0) void mutate(MATCH_RUN_ACTIVE_KEY);
      return saved;
    },
    [saveSettings, mutate]
  );

  /**
   * Opens the auto-score options from a "Change" elsewhere: the search bar
   * comes into view first, so the menu opens next to its control there
   * (centered when the bar is off screen, so the menu fits under it; only
   * as far as needed when part of it shows), and focus goes back to the
   * "Change".
   */
  const openAutoScoreFrom = (opener: HTMLElement) => {
    const anchor = autoScoreAnchorRef.current;
    if (anchor) {
      const { top, bottom } = anchor.getBoundingClientRect();
      const offScreen = bottom < 0 || top > window.innerHeight;
      anchor.scrollIntoView?.({ block: offScreen ? "center" : "nearest" });
    }
    setAutoScoreOpener(opener);
    setAutoScoreOpen(true);
  };

  /** The auto-score toggle and its options, inside the search bar's input box. */
  const renderAutoScoreControl = () => (
    <AutoScoreControl
      settings={scoreSettings.settings}
      loadError={scoreSettings.error}
      onRetryLoad={() => void scoreSettings.refresh()}
      onSave={saveScoreSettings}
      saveError={scoreSettings.saveError}
      onClearError={scoreSettings.clearSaveError}
      onToggleWaiting={scoreSettings.setToggleWaiting}
      open={autoScoreOpen}
      onOpenChange={(next) => {
        setAutoScoreOpen(next);
        if (!next) setAutoScoreOpener(null);
      }}
      opener={autoScoreOpener}
      anchorRef={autoScoreAnchorRef}
    />
  );

  const buildIntoEditor = () => {
    setBuildFunds(null);
    setInboxBuildError(null);
    draft
      .build("seed")
      .then((response) => {
        if (!announceBuildCharge(response) && response.built.queries.length === 0) {
          showSnackbar(NO_PROFILE_SEARCHES_MESSAGE, "info");
        }
      })
      .catch((err: unknown) => {
        // Toasts, as for suggestions: a 402 with its top-up action, anything else with Try again.
        const funds = parseInsufficientFunds(err);
        if (funds) setBuildFunds(funds);
        else setInboxBuildError(err);
      });
  };

  const runSavedSearch = async (saved: SavedJobSearch) => {
    // One at a time: a double click must not apply and search twice.
    if (applyingRef.current) return;
    applyingRef.current = true;
    setApplying(true);
    try {
      setNotice(null);
      setCtaDismissed(true);
      try {
        const applied = await savedSearches.apply(saved.id);
        if (state.tab !== "jobs") setTab("jobs");
        setFilters(normalizeFilters(applied.filters));
        setSort(applied.sort);
        // Neither the saved search nor the draft had a Location: the run would be refused.
        if ((applied.locations ?? []).length === 0) {
          setNotice({ severity: "info", message: LOCATION_REQUIRED_MESSAGE });
          return;
        }
      } catch (err) {
        setNotice({
          severity: "error",
          message: getJobsErrorMessage(err, "Could not load the saved search. Please try again."),
        });
        return;
      }
      await startSearch({}, true);
    } finally {
      applyingRef.current = false;
      setApplying(false);
    }
  };

  const saveCurrentSearch = async (name: string) => {
    await savedSearches.save(name);
    showSnackbar("Search saved", "success");
  };

  const deleteSavedSearch = (saved: SavedJobSearch) => {
    savedSearches
      .remove(saved.id)
      .catch((err: unknown) =>
        showSnackbar(getJobsErrorMessage(err, "Could not delete the saved search."), "error")
      );
  };

  /**
   * Hides a job with an undo. A stack showing it shows the job that takes
   * its place (and keeps showing that one if the job comes back); hidden
   * from its card (`fromCard`), focus then moves to that job's Hide button,
   * or to the first control of the next card when the stack is gone.
   */
  const handleHide = useCallback(
    (item: FeedItem, fromCard = false) => {
      setUndoItem(item);
      // Hidden: it leaves the drawer's stack too (see `drawerStack`).
      setHiddenHere((current) => toggled(current, item.postingId, true));
      const stack = showInstead(item.postingId);
      hideFocusRef.current = stack && fromCard ? { postingId: item.postingId, key: stack.key, cell: stack.cell } : null;
      hide(item.postingId).catch((err: unknown) => {
        hideFocusRef.current = null;
        setUndoItem(null);
        showSnackbar(getJobsErrorMessage(err, "Could not hide the job."), "error");
      });
    },
    [hide, showSnackbar, showInstead]
  );
  const hideFromCard = useCallback((item: FeedItem) => handleHide(item, true), [handleHide]);

  useEffect(() => {
    const pending = hideFocusRef.current;
    if (!pending || !stacks) return;
    const cell = stacks.findIndex((stack) => stack.key === pending.key);
    // Not replaced yet: the stack still shows the hidden job.
    if (cell !== -1 && stacks[cell].items[stacks[cell].index]?.postingId === pending.postingId) return;
    hideFocusRef.current = null;
    const cells = feedListRef.current?.querySelectorAll<HTMLElement>("ul > li");
    if (!cells || cells.length === 0) return;
    if (cell !== -1) {
      cells[cell]?.querySelector<HTMLElement>("button[aria-label='Not interested']")?.focus();
      return;
    }
    cells[Math.min(pending.cell, cells.length - 1)].querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [stacks]);

  const handleUnhide = useCallback(
    (item: FeedItem) => {
      setHiddenHere((current) => toggled(current, item.postingId, false));
      unhide(item.postingId).catch((err: unknown) => {
        setHiddenHere((current) => toggled(current, item.postingId, true));
        showSnackbar(getJobsErrorMessage(err, "Could not restore the job."), "error");
      });
    },
    [unhide, showSnackbar]
  );

  const handleUndoHide = () => {
    const item = undoItem;
    setUndoItem(null);
    if (item) handleUnhide(item);
  };

  // The panel already recorded `applied`: its state shows everywhere at once, then the feeds and the detail refetch.
  const handleApplied = useCallback(
    (item: FeedItem, appliedState: JobState) => {
      setAppliedHere((current) => toggled(current, item.postingId, appliedState.appliedAt !== null));
      void applyState(item.postingId, appliedState);
      void revalidateDetails();
    },
    [applyState, revalidateDetails]
  );


  /** "Did you apply?" per job, shared by its card and the drawer. */
  const applyQuestions = useApplyQuestions({
    // The cards on screen: the feed keeps its last page while another tab shows.
    items: state.tab === "jobs" && status && !isFirstTime ? cardItems : NO_CARDS,
    drawerPostingId: drawerJob,
    onApplied: handleApplied,
  });

  const startMatch = async (selection: ScoreSelection, options: StartMatchRunOptions) => {
    await matchRuns.start(selection, options);
    // Its jobs are waiting now: their cards say so instead of offering Score.
    void revalidateFeeds(mutate);
    void revalidateDetails();
  };

  /** After a cancel: the toolbar's Score jobs, or the progress area where the row was. */
  const focusAfterCancel = () => {
    const pending = cancelFocusRef.current;
    if (!pending.succeeded || pending.confirming) return;
    pending.succeeded = false;
    const button = scoreJobsButtonRef.current;
    (button && button.isConnected && !button.disabled ? button : progressAreaRef.current)?.focus();
  };

  const cancelRun = (run: MatchRun, confirmed = false) => {
    cancelFocusRef.current = { succeeded: false, confirming: confirmed };
    setCancelTarget(null);
    setCancellingRunIds((current) => new Set(current).add(run.id));
    matchRuns
      .cancel(run)
      .then(() => {
        // Its row goes away with the run: focus moves to a stable place instead.
        cancelFocusRef.current.succeeded = true;
        focusAfterCancel();
      })
      .catch((err: unknown) =>
        showSnackbar(getJobsErrorMessage(err, "Could not cancel the scoring. Please try again."), "error")
      )
      .finally(() =>
        setCancellingRunIds((current) => new Set(Array.from(current).filter((runId) => runId !== run.id)))
      );
  };

  /** A free run is cancelled at once (it gives the free match back); a paid one is confirmed first. */
  const requestCancelRun = (run: MatchRun) => {
    if (run.free) cancelRun(run);
    else setCancelTarget(run);
  };

  /** A job's title from the list on screen or its loaded detail, for a summary that names it. */
  const jobTitleOf = (postingId: string): string | null => {
    const listed = itemsRef.current.find((item) => item.postingId === postingId);
    if (listed) return listed.job.title;
    const detail = cache.get(unstable_serialize(postingDetailKey(postingId)))?.data as FeedItem | undefined;
    return detail?.job.title ?? null;
  };

  const handleNotFound = useCallback(() => {
    showSnackbar(JOB_NOT_FOUND_MESSAGE, "info");
    closeJob();
  }, [showSnackbar, closeJob]);

  /** Scores one job from the drawer (its action bar, or the match section of an unscored job). */
  const scoreJob = useCallback((target: FeedItem) => openScoreDialog([target.postingId]), [openScoreDialog]);

  /**
   * "Add description" (a card, the drawer's action bar) and "Add
   * description and score" (the drawer's match section) of a job that only
   * has a short description: the dialog saves the pasted full description,
   * closes, then queues the job through the card's own Score (its states
   * and its error line, so a lack of balance shows on the card).
   */
  const [describeTarget, setDescribeTarget] = useState<FeedItem | null>(null);
  const descriptions = usePostingDescription();
  const saveDescriptionAndScore = async (text: string) => {
    if (!describeTarget) return;
    await descriptions.save(describeTarget.postingId, text);
    void scoreCard(describeTarget);
  };

  const renderActions = useCallback(
    (item: FeedItem, inDrawer: boolean) => (
      <JobCardActions
        item={item}
        onToggleSave={toggleSave}
        onHide={inDrawer ? handleHide : hideFromCard}
        onUnhide={handleUnhide}
        onApply={(target) => applyQuestions.open(target, inDrawer ? "drawer" : "card")}
        applyPanelOpen={applyQuestions.isOpen(item.postingId, inDrawer ? "drawer" : "card")}
        onRescore={inDrawer ? scoreJob : undefined}
        scoring={{
          onScore: (target) => void scoreCard(target),
          requesting: isScoreRequesting(item.postingId),
          error: scoreErrorOf(item.postingId),
          onAddDescription: setDescribeTarget,
          describing: describeTarget?.postingId === item.postingId,
        }}
        primaryApply={inDrawer}
        // The job drawer covers the chat: close it so the chat shows, unless it was closed or moved on meanwhile.
        onAddedToChat={inDrawer ? () => closeJobIfShowing(item.postingId) : undefined}
      />
    ),
    [
      toggleSave,
      handleHide,
      hideFromCard,
      handleUnhide,
      applyQuestions,
      scoreJob,
      scoreCard,
      isScoreRequesting,
      scoreErrorOf,
      describeTarget,
      closeJobIfShowing,
    ]
  );
  const renderDrawerActions = useCallback((item: FeedItem) => renderActions(item, true), [renderActions]);

  const renderDrawerApplyPanel = useCallback(
    (item: FeedItem) => {
      const question = applyQuestions.panelProps(item, "drawer");
      return question && <ApplyPanel variant="inline" item={item} {...question} />;
    },
    [applyQuestions]
  );

  // A card's failed Score no longer applies once its job is queued, scoring or scored another way.
  useEffect(() => clearResolved(items), [items, clearResolved]);
  itemsRef.current = items;
  const feedJobs = useMemo(() => cardItems.map((item) => item.job), [cardItems]);

  /**
   * "Score jobs" (or "Score them" with what auto-score left, `preset`): the
   * page's unscored jobs that are not waiting yet (on a stacked page, every
   * unscored job of its stacks), every unscored job matching the filters, or
   * the top N.
   */
  const openScoreChoices = (preset?: RemainingSelection) => {
    // Only what can be scored: a job with only a short description is never promised a score.
    const page = items.filter((item) => item.match === null && !item.scoring && item.scorable !== false);
    setScoreDialog((current) => ({
      seq: (current?.seq ?? 0) + 1,
      postingIds: [],
      choices: {
        pagePostingIds: page.map((item) => item.postingId),
        pageStacks: stacks ? { stackKeys: stacks.map((stack) => stack.key), sort: state.sort } : undefined,
        filters: normalizeFilters(state.filters),
        view: state.view,
        preset,
      },
    }));
  };
  const handleDrawerSeen = useCallback(
    (postingId: string) => {
      setSeenInDrawer((current) => toggled(current, postingId, true));
      markSeen(postingId);
    },
    [markSeen]
  );

  /** With "Hide viewed" a job shown in the drawer, so seen, leaves the list with the next read. */
  const hideViewed = state.view === "all" && Boolean(state.filters.hideViewed);
  /** The drawer's stack as it was, while the drawer is open. */
  const [keptDrawerStack, setKeptDrawerStack] = useState<DrawerStack | null>(null);

  /**
   * The stack of 2 or more jobs the drawer's job is loaded in, and its place
   * there: the drawer shows its bar. With "Hide viewed" the stack is kept as
   * it was while the drawer is open: a job that left the list only because
   * the drawer showed it (seen) stays in it, at its place, so the bar does
   * not go away and the jobs seen meanwhile stay reachable; when the whole
   * stack left the page (its best job seen, it now sorts on a later page),
   * all its jobs stay. A job hidden, or applied to with "Hide applied", leaves
   * it all the same. `live` is the list's stack, when it is on the page.
   */
  const drawerStack = useMemo(() => {
    if (!stacks || !drawerJob) return null;
    const kept = hideViewed ? keptDrawerStack : null;
    const live =
      stacks.find((stack) => stack.items.some((item) => item.postingId === drawerJob)) ??
      (kept ? stacks.find((stack) => stack.key === kept.key) : undefined);
    if (!live && !kept) return null;
    let stackItems = live?.items ?? [];
    let total = live?.total ?? 0;
    if (kept && (!live || live.key === kept.key)) {
      const hideApplied = Boolean(state.filters.hideApplied);
      const stays = (item: FeedItem) =>
        !hiddenHere.has(item.postingId) &&
        !(hideApplied && (item.state.appliedAt !== null || appliedHere.has(item.postingId))) &&
        // Off the page, the stack's jobs are still in the list; on it, only a job seen here left for that.
        (!live || seenInDrawer.has(item.postingId));
      const withKept = withKeptJobs(kept.items, stackItems, (postingId) => {
        const item = kept.items.find((candidate) => candidate.postingId === postingId);
        return item !== undefined && stays(item);
      });
      // The list no longer counts the jobs that stay only here; off the page it counts none, and loads none.
      total += withKept.length - stackItems.length;
      stackItems = withKept;
    }
    const index = stackItems.findIndex((item) => item.postingId === drawerJob);
    total = Math.max(total, stackItems.length);
    if (index === -1 || total < 2) return null;
    return {
      key: live?.key ?? (kept as DrawerStack).key,
      company: live?.company ?? (kept as DrawerStack).company,
      total,
      items: stackItems,
      index,
      live,
    };
  }, [stacks, drawerJob, hideViewed, keptDrawerStack, seenInDrawer, hiddenHere, appliedHere, state.filters.hideApplied]);

  useEffect(() => {
    if (!drawerJob) {
      setKeptDrawerStack(null);
      return;
    }
    if (!drawerStack) return;
    const { key, company, items: stackItems } = drawerStack;
    setKeptDrawerStack((kept) =>
      kept &&
      kept.key === key &&
      kept.items.length === stackItems.length &&
      kept.items.every((item, at) => item === stackItems[at])
        ? kept
        : { key, company, items: stackItems }
    );
  }, [drawerJob, drawerStack]);

  const drawerFallback =
    items.find((item) => item.postingId === drawerJob) ?? drawerStack?.items.find((item) => item.postingId === drawerJob);

  /**
   * The drawer's stack bar: a move opens the neighbour in the drawer (the
   * history entry is replaced, so Back still closes it; never once the
   * drawer closed) and makes it the job the card shows, so the card shows
   * the last one when the drawer closes. Keyed by the stack, so it stays
   * mounted from job to job.
   */
  const renderDrawerStackBar = () => {
    if (!drawerStack || !drawerJob) return null;
    const { key, company, total, items: stackItems, index, live } = drawerStack;
    return (
      <JobStackBar
        key={key}
        total={total}
        index={index}
        loaded={stackItems.length}
        company={company}
        title={stackItems[index].job.title}
        shownKey={`${stackListId}|${drawerJob}`}
        onIndexChange={(next) => {
          const target = stackItems[next];
          if (!target || !replaceJobIfShowing(drawerJob, target.postingId)) return;
          setDrawerMoves((moves) => ({
            asked: [...(moves?.asked ?? []), target.postingId],
            shown: moves?.shown ?? 0,
          }));
          // The card shows it too, when the list still has it.
          const shownOnCard = live?.items.findIndex((item) => item.postingId === target.postingId) ?? -1;
          if (live && shownOnCard !== -1) feedStacks.show(live.key, shownOnCard);
        }}
        onLoadMore={() => feedStacks.loadMore(key)}
        loadingMore={live?.loadingMore ?? false}
        loadMoreFailed={live?.loadMoreFailed ?? false}
        lockedReason={applyQuestions.isOpen(drawerJob, "drawer") ? DRAWER_STACK_LOCKED : undefined}
      />
    );
  };

  const searching = searchRun.isActive || searchRun.starting;
  // A job scored from its card reports only what went wrong: its card shows the rest.
  const matchSummaries = matchRuns.finished.filter(
    (run) => run.lane === "bulk" || run.status !== "completed" || run.scored === 0 || run.skipped.length > 0
  );

  const renderCardApplyPanel = (item: FeedItem) => {
    const question = applyQuestions.panelProps(item, "card");
    return question ? <ApplyPanel item={item} {...question} /> : undefined;
  };

  /**
   * A job's card. In a stack (`header`: its bar) the card stays mounted as the
   * stack moves, so its actions are keyed by the job: none of their state
   * passes to the next one.
   */
  const renderCard = (item: FeedItem, header?: React.ReactNode, key?: string) => {
    const notice = scoreNotice(item);
    return (
      <JobCard
        key={key}
        job={item.job}
        match={item.match}
        requirements={item.requirements}
        isNew={item.isNew}
        seen={item.state.seenAt !== null}
        stale={item.isStale}
        providerLastSeenAt={item.providerLastSeenAt}
        scoreOutdated={notice === "outdated"}
        updating={notice === "updating"}
        outdatedReason={item.outdatedReason}
        hasCustomDescription={item.state.hasCustomDescription}
        shortDescriptionNote={SHORT_DESCRIPTION_NOT_SCORED_NOTE}
        onRescore={() => openScoreDialog([item.postingId])}
        stateChips={<JobStateChips state={item.state} />}
        onClick={() => openJob(item.postingId)}
        actions={<React.Fragment key={item.postingId}>{renderActions(item, false)}</React.Fragment>}
        overlay={renderCardApplyPanel(item)}
        header={header}
      />
    );
  };

  const renderEmptyFeed = (): EmptyStateProps => {
    if (state.page > 1 && feed.total > 0) {
      return {
        icon: <SearchOffIcon />,
        title: "No jobs on this page",
        action: { label: "Back to the first page", onClick: () => setPage(1) },
      };
    }
    if (hasFilters) {
      return {
        icon: <SearchOffIcon />,
        title: "No jobs match these filters",
        message: "Try removing some filters.",
        action: { label: "Clear filters", onClick: () => setFilters(clearFiltersInView(state.filters, state.view)) },
      };
    }
    switch (state.view) {
      case "saved":
        return { icon: <BookmarkBorderIcon />, title: "No saved jobs yet", message: "Bookmark jobs to keep them here." };
      case "applied":
        return {
          icon: <CheckCircleOutlineIcon />,
          title: "No applied jobs yet",
          message: "Jobs you apply to or mark as applied show up here.",
        };
      case "hidden":
        return {
          icon: <VisibilityOffOutlinedIcon />,
          title: "No hidden jobs",
          message: "Jobs you mark as not interested show up here, where you can unhide them.",
        };
      default:
        if (searching) {
          return {
            icon: <TravelExploreIcon />,
            title: "Searching for jobs",
            message: "New jobs show up here when the search finishes.",
          };
        }
        if (status?.hasPreviousSearch) {
          // Every job found may be hidden: they are not lost.
          return (feed.counts?.hidden ?? 0) > 0
            ? {
                icon: <SearchOffIcon />,
                title: "No jobs to show",
                message: "Jobs you hid are in the Hidden tab. Try different or broader searches.",
              }
            : { icon: <SearchOffIcon />, title: "No jobs found", message: "Try different or broader searches." };
        }
        return {
          icon: <TravelExploreIcon />,
          title: "Start a search",
          message: "Add searches above, or let us build them from your profile.",
          action:
            draft.queries.length === 0
              ? { label: "Build from my profile", onClick: buildIntoEditor }
              : undefined,
        };
    }
  };

  const renderFeed = () => {
    if (feed.error && !feed.data) {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void feed.refresh()}>
              Try again
            </Button>
          }
        >
          {getJobsErrorMessage(feed.error, "Could not load your jobs. Please try again.")}
        </Alert>
      );
    }
    // The request failed after a filter, sort or page change (or a refresh): the earlier list stays,
    // and the warning gives the reason, then says so; over an empty earlier list, the reason alone.
    // A refused request (4xx other than 429) fails again as it is, so it gets no Try again.
    const status = getApiErrorStatus(feed.error);
    const retryable = status === null || status === 429 || status >= 500;
    const retry = retryable ? (
      <Button color="inherit" size="small" onClick={() => void feed.refresh()} aria-label="Try again to load the list">
        Try again
      </Button>
    ) : undefined;
    if (feed.data && items.length === 0) {
      // An empty state would say why this list is empty, which the failed request could not tell:
      // the reason takes its place (inline, it is all there is to see).
      return feed.error ? (
        <Alert severity="warning" action={retry} sx={{ mb: 2 }}>
          {getJobsErrorMessage(feed.error, "Could not load this list.")}
        </Alert>
      ) : (
        <EmptyState {...renderEmptyFeed()} />
      );
    }
    return (
      <>
        {feed.error && !feedErrorDismissed && (
          // Over the earlier results: a toast, so the list keeps its place.
          <Toast severity="warning" action={retry} onClose={() => setFeedErrorDismissed(true)}>
            {`${getJobsErrorMessage(feed.error, "Could not update the list.")} Showing earlier results.`}
          </Toast>
        )}
        <JobCardGrid loading={feed.isLoading && !feed.data} aria-label="Your jobs">
          {stacks
            ? stacks.map((stack) => {
                const item = stack.items[stack.index];
                return (
                  // Keyed by the stack, stacked or not, so a stack that drops to one job keeps its cell and card.
                  <JobCardStack
                    key={stack.key}
                    total={stack.total}
                    index={stack.index}
                    loaded={stack.items.length}
                    company={stack.company}
                    title={item.job.title}
                    shownKey={`${stackListId}|${item.postingId}`}
                    onIndexChange={(index) => feedStacks.show(stack.key, index)}
                    onLoadMore={() => feedStacks.loadMore(stack.key)}
                    loadingMore={stack.loadingMore}
                    loadMoreFailed={stack.loadMoreFailed}
                  >
                    {(header) => renderCard(item, header)}
                  </JobCardStack>
                );
              })
            : items.map((item) => renderCard(item, undefined, item.postingId))}
        </JobCardGrid>
      </>
    );
  };

  const renderSaveSearch = (props: Pick<SaveSearchButtonProps, "label" | "variant" | "size"> = {}) => (
    <SaveSearchButton
      {...props}
      queries={draft.queries}
      locations={draft.locations}
      filters={state.filters}
      sort={state.sort}
      onSave={saveCurrentSearch}
      disabled={!draftLoaded}
    />
  );

  // Two blocks, search and results: 24px between them, 16px inside each (E1).
  const renderInbox = () => (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <JobSearchBar
          queries={draft.queries}
          onAdd={draft.addQuery}
          onRemove={draft.removeQuery}
          onSuggest={handleSuggest}
          suggesting={draft.suggesting}
          isAi={draft.isAi}
          reasonOf={draft.reasonOf}
          locations={draft.locations}
          onLocationsChange={draft.setLocations}
          onSearch={() => void startSearch()}
          searching={searching}
          // With the free match waiting, an Add says the list is built before its one free run.
          freeMatchPending={Boolean(status?.freeMatchAvailable)}
          disabled={!draftLoaded}
          // A failed load shows the empty bar under its error, not "Loading..." for ever.
          loading={!draftLoaded && draft.error === undefined}
          lastSearchedAt={status?.lastCompletedRun?.finishedAt ?? null}
          saveAction={renderSaveSearch({ variant: "text", size: "small" })}
          autoScore={renderAutoScoreControl()}
          // Said in the options while they are open, in a toast otherwise.
          autoScoreError={autoScoreOpen ? null : scoreSettings.saveError}
          onDismissAutoScoreError={() => scoreSettings.clearSaveError()}
        />
        {buildFunds && <InsufficientFundsToast info={buildFunds} onClose={() => setBuildFunds(null)} />}
        {inboxBuildError !== null && (
          <Toast
            severity="error"
            onClose={() => setInboxBuildError(null)}
            action={
              // Without an account a retry fails the same way: signing in again is the way out.
              getJobsErrorCode(inboxBuildError) === "ACCOUNT_NOT_FOUND" ? undefined : (
                <Button color="inherit" size="small" onClick={buildIntoEditor} disabled={draft.building}>
                  Try again
                </Button>
              )
            }
          >
            {describeBuildError(inboxBuildError)}
          </Toast>
        )}
        {/* While a run is active, the progress banner says whether it starts the free match. */}
        {status?.freeMatchAvailable && !searching && (
          <Alert severity="info">
            {scoreSettings.settings?.autoScore
              ? `Your free match will score the top ${status.freeMatchJobLimit} jobs of your next search, free. Auto-score then scores more new jobs, up to ${formatCurrency(scoreSettings.settings.limitCents)} per search, while you have balance.`
              : `Your free match will score the top results of your next search (up to ${status.freeMatchJobLimit} jobs, free).`}
          </Alert>
        )}
        {draft.error !== undefined && !draftLoaded && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void draft.refresh()}>
                Try again
              </Button>
            }
          >
            Could not load your searches.
          </Alert>
        )}
        {draft.saveError !== null &&
          draft.saveError !== dismissedSaveError &&
          // Without an account no save can work: sending it again would fail the same way.
          (getJobsErrorCode(draft.saveError) === "ACCOUNT_NOT_FOUND" ? (
            <Toast severity="error" onClose={() => setDismissedSaveError(draft.saveError)}>
              {ACCOUNT_NOT_FOUND_MESSAGE}
            </Toast>
          ) : (
            <Toast severity="warning" onClose={() => setDismissedSaveError(draft.saveError)}>
              Your latest search changes are not saved yet. They are sent again with your next change or search.
            </Toast>
          ))}
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <StatusViewTabs
          view={state.view}
          counts={feed.counts}
          onChange={setView}
          controlsId={FEED_LIST_ID}
          sx={{ borderBottom: 1, borderColor: "divider" }}
        />
        <JobFilterBar
          filters={state.filters}
          view={state.view}
          onFiltersChange={setFilters}
          onOpenFilters={(category) => {
            setFiltersDialog({ category });
            setFiltersShown(true);
          }}
          sort={state.sort}
          onSortChange={setSort}
        />
        <ActionBar
          total={feed.data ? feed.total : null}
          scoreAction={
            <ScoreMatchesButton
              buttonRef={scoreJobsButtonRef}
              onClick={() => openScoreChoices()}
              busy={matchRuns.starting}
              disabled={!feed.data || feed.total === 0}
            />
          }
        />
        <Box id={FEED_LIST_ID} ref={feedListRef} role="tabpanel" aria-labelledby={statusViewTabId(state.view)}>
          {renderFeed()}
          {/* The rest of each stack's jobs as the user flips it. */}
          {feedStacks.batches.map((query) => (
            <StackBatchLoader key={feedKey(query)[1]} query={query} onChange={feedStacks.onBatchChange} />
          ))}
        </Box>
        <JobListAttribution
          jobs={feedJobs}
          creditExchangeRates
          exchangeRatesInUse={state.filters.salaryMin !== undefined}
        />
        {feed.data && (
          // A stacked list pages over its stacks, one per company.
          <Pagination
            page={state.page}
            limit={feed.data.limit}
            total={feed.data.stacks ? (feed.data.stackTotal ?? feed.data.stacks.length) : feed.total}
            unit={feed.data.stacks ? "companies" : "jobs"}
            onPageChange={setPage}
          />
        )}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ height: "100vh", overflow: "auto", bgcolor: "background.default" }}>
      <Box
        sx={{
          maxWidth: 1400,
          mx: "auto",
          p: { xs: 2, sm: 3, md: 4 },
          pb: { xs: `${bottomNavHeight + 24}px`, md: 4 },
        }}
      >
        <Box sx={{ mb: 2 }}>
          <Typography variant="h4" component="h1" fontWeight={600} gutterBottom>
            Jobs For You
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Jobs matched to your profile, with the skills you have and the ones you are missing.
          </Typography>
        </Box>

        <Tabs
          value={state.tab}
          onChange={(_event, next: JobsTab) => setTab(next)}
          variant="scrollable"
          allowScrollButtonsMobile
          aria-label="Jobs For You sections"
          sx={{ borderBottom: 1, borderColor: "divider" }}
        >
          <Tab value="jobs" label="Jobs" id={tabId("jobs")} aria-controls={panelId("jobs")} />
          <Tab
            value="searches"
            label={`Saved searches (${savedSearches.savedSearches.length})`}
            id={tabId("searches")}
            aria-controls={panelId("searches")}
          />
        </Tabs>

        {/* Outside the panels: a saved search run from its tab can fail before the Jobs tab opens. */}
        {notice && (
          <Toast severity={notice.severity} onClose={() => setNotice(null)}>
            {notice.message}
          </Toast>
        )}

        <TabPanel tab="jobs" current={state.tab}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <RunProgressBanner
              searchRun={searchRun.run}
              searchSummary={searchSummary}
              onDismissSearchSummary={() => setSearchSummary(null)}
              filtersActive={summaryFiltered}
              freeMatchInDialog={summaryFreeMatchInDialog}
              jobTitleOf={jobTitleOf}
              onScoreRemaining={openScoreChoices}
              onScoreJobs={(postingIds, dialogNotice) => openScoreDialog(postingIds, dialogNotice)}
              // "Change" opens the options of the toggle in the search bar, so only while the bar is there.
              onChangeAutoScore={status && !isFirstTime ? openAutoScoreFrom : undefined}
              matchRuns={matchRuns.runs}
              finishedMatchRuns={matchSummaries}
              onDismissMatchSummary={(run) => matchRuns.dismiss(run.id)}
              onCancelMatchRun={requestCancelRun}
              cancellingRunIds={cancellingRunIds}
              areaRef={progressAreaRef}
            />
            {!status &&
              (statusError ? (
                <Alert
                  severity="error"
                  action={
                    <Button color="inherit" size="small" onClick={() => void refreshStatus()}>
                      Try again
                    </Button>
                  }
                >
                  Could not load Jobs For You. Please try again.
                </Alert>
              ) : (
                <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                  <CircularProgress aria-label="Loading Jobs For You" />
                </Box>
              ))}
            {status && isFirstTime && (
              <FirstTimeCTA
                autoScoreLimitCents={scoreSettings.settings?.autoScore ? scoreSettings.settings.limitCents : null}
                status={status}
                queries={draftLoaded ? draft.queries : null}
                isAi={draft.isAi}
                reasonOf={draft.reasonOf}
                building={draft.building}
                buildError={buildError}
                onRetryBuild={buildPreview}
                locations={draft.locations}
                onLocationsChange={draft.setLocations}
                onStart={() => void startSearch()}
                running={searching}
                onEditSearches={() => setCtaDismissed(true)}
              />
            )}
            {status && !isFirstTime && renderInbox()}
          </Box>
        </TabPanel>

        <TabPanel tab="searches" current={state.tab}>
          <SavedSearchesTab
            savedSearches={savedSearches.savedSearches}
            isLoading={savedSearches.isLoading}
            error={savedSearches.error}
            onRetry={() => void savedSearches.refresh()}
            onLoad={(saved) => void runSavedSearch(saved)}
            onDelete={deleteSavedSearch}
            disabled={searching || applying}
            saveAction={renderSaveSearch({ label: "Save current search" })}
          />
        </TabPanel>
      </Box>

      <JobDetailDrawer
        postingId={drawerJob}
        fallback={drawerFallback}
        onClose={closeJob}
        onSeen={handleDrawerSeen}
        onNotFound={handleNotFound}
        renderActions={renderDrawerActions}
        onScore={scoreJob}
        onAddDescription={setDescribeTarget}
        scoreRequesting={drawerJob !== null && isScoreRequesting(drawerJob)}
        describing={describeTarget !== null && describeTarget.postingId === drawerJob}
        renderApplyPanel={renderDrawerApplyPanel}
        stackBar={renderDrawerStackBar()}
      />

      <JobFiltersDialog
        open={filtersDialog !== null}
        filters={state.filters}
        view={state.view}
        facets={facets}
        initialCategory={filtersDialog?.category}
        onApply={setFilters}
        onClose={() => setFiltersDialog(null)}
        onExited={() => setFiltersShown(false)}
      />

      <PostingDescriptionDialog
        open={describeTarget !== null}
        title="Add the full description"
        submitLabel="Save and score"
        onSave={saveDescriptionAndScore}
        onClose={() => setDescribeTarget(null)}
      />

      {scoreDialog && (
        <ScoreMatchesDialog
          key={scoreDialog.seq}
          postingIds={scoreDialog.postingIds}
          choices={scoreDialog.choices}
          notice={scoreDialog.notice}
          onStart={startMatch}
          // A replaced request's dialog must not close the newer one.
          onClose={() => setScoreDialog((current) => (current?.seq === scoreDialog.seq ? null : current))}
        />
      )}

      <JobsDialog
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        maxWidth="xs"
        fullScreen={false}
        // Closed (the page is no longer hidden): a cancel that succeeded meanwhile moves focus now.
        slotProps={{
          transition: {
            onExited: () => {
              cancelFocusRef.current.confirming = false;
              focusAfterCancel();
            },
          },
        }}
        title={
          shownCancelTarget
            ? `Cancel scoring ${shownCancelTarget.total} ${shownCancelTarget.total === 1 ? "job" : "jobs"}?`
            : ""
        }
        // The sentence describes the dialog, so it is announced with the title.
        subtitle={
          shownCancelTarget?.total === 1
            ? "It has not started, so nothing is charged. You can score it again later."
            : "They have not started, so nothing is charged. You can score them again later."
        }
        actions={
          <>
            <Button onClick={() => setCancelTarget(null)}>Keep waiting</Button>
            <Button variant="contained" autoFocus onClick={() => cancelTarget && cancelRun(cancelTarget, true)}>
              Cancel scoring
            </Button>
          </>
        }
      />

      {undoItem && (
        // In the toast stack with the other notices; Undo only lasts a while (it stays while hovered or focused).
        <Toast
          key={undoItem.postingId}
          autoHideDuration={TOAST_DURATION_MS}
          onClose={() => setUndoItem(null)}
          action={
            <Button size="small" onClick={handleUndoHide}>
              Undo
            </Button>
          }
        >
          {`Hidden "${undoItem.job.title}"`}
        </Toast>
      )}
    </Box>
  );
}
