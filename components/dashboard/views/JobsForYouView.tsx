"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { unstable_serialize, useSWRConfig } from "swr";
import { Alert, Box, Button, CircularProgress, Tab, Tabs } from "@mui/material";
import type { AlertColor } from "@mui/material";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import TravelExploreIcon from "@mui/icons-material/TravelExplore";
import { JobStateChips, openJobsText } from "@/components/jobs";
import JobsDialog from "@/components/jobs/JobsDialog";
import Toast, { TOAST_DURATION_MS } from "@/components/common/Toast";
import type { EmptyStateProps } from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import Page from "@/components/ui/patterns/Page";
import { APPLICATIONS_KEY } from "@/hooks/useApplications";
import { isCvListKey } from "@/hooks/useCvList";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";
import { useSnackbar } from "@/hooks/useSnackbar";
import { deleteApplication } from "@/lib/api/applications";
import type { JobsTab } from "@/lib/jobs/feedUrlState";
import { filtersInView, normalizeFilters } from "@/lib/jobs/jobFilters";
import {
  getJobsErrorCode,
  getJobsErrorMessage,
  parseInsufficientFunds,
  type InsufficientFundsInfo,
} from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { formatCurrency } from "@/lib/formatters";
import { useBillingStore } from "@/store/billingStore";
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
import ApplyPanel from "./jobs-for-you/components/ApplyPanel";
import AutoScoreControl from "./jobs-for-you/components/AutoScoreControl";
import { describeBuildError } from "./jobs-for-you/components/buildMessages";
import { InsufficientFundsToast } from "./jobs-for-you/components/InsufficientFundsAlert";
import JobCardActions from "./jobs-for-you/components/JobCardActions";
import JobSearchBar from "./jobs-for-you/components/JobSearchBar";
import JobFiltersPanel, { type JobFiltersProps } from "./jobs-for-you/components/JobFiltersPanel";
import JobsResults from "./jobs-for-you/components/JobsResults";
import PostingDescriptionDialog from "./jobs-for-you/components/PostingDescriptionDialog";
import RunProgressBanner, { type RemainingSelection } from "./jobs-for-you/components/RunProgressBanner";
import SaveSearchButton, { type SaveSearchButtonProps } from "./jobs-for-you/components/SaveSearchButton";
import SavedSearchesTab from "./jobs-for-you/components/SavedSearchesTab";
import ScoreMatchesButton from "./jobs-for-you/components/ScoreMatchesButton";
import ScoreMatchesDialog, { type ScoreChoices } from "./jobs-for-you/components/ScoreMatchesDialog";
import { useApplyQuestions } from "./jobs-for-you/hooks/useApplyQuestions";
import { CARRY_OVER_KEYS, useBoardCarryOver } from "./jobs-for-you/hooks/useBoardCarryOver";
import { useBoardImport } from "./jobs-for-you/hooks/useBoardImport";
import { useBoardStats } from "./jobs-for-you/hooks/useBoardStats";
import { useCardScoring } from "./jobs-for-you/hooks/useCardScoring";
import { toggled, useDrawerStack } from "./jobs-for-you/hooks/useDrawerStack";
import { revalidateFeeds } from "./jobs-for-you/hooks/useJobsFeed";
import { useJobsResults } from "./jobs-for-you/hooks/useJobsResults";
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

/** No cards on screen (another tab, or before the status loads). */
const NO_CARDS: FeedItem[] = [];

/** The controls focus can move to in a card's cell. */
const FOCUSABLE = "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";

/** Why the drawer's stack arrows wait: moving would lose the open question about the job shown. */
interface Notice {
  severity: AlertColor;
  message: string;
}

/** A job that just left All (hidden, or marked applied), with the toast that can bring it back. */
interface UndoTarget {
  kind: "hidden" | "applied";
  item: FeedItem;
  /** An "applied" answer that made the job's application: Undo deletes it too. */
  applicationId?: string | null;
}

/** The control a left card's place focuses next: the same action, on the job that takes its place. */
const NEXT_FOCUS_LABEL_KEY = {
  hidden: "hideButton.label",
  applied: "markAppliedButton.markApplied",
} as const satisfies Record<UndoTarget["kind"], "hideButton.label" | "markAppliedButton.markApplied">;

interface ScoreDialogState {
  /** Bumped by every request; the dialog is keyed by it, so a request made while it is open remounts it. */
  seq: number;
  /** Fixed jobs (one job); unused with `choices`. */
  postingIds: string[];
  /** The toolbar's choice of jobs (this page, the filters, the top N). */
  choices?: ScoreChoices;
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
 * them; "Change" in a search summary opens them there). Every visit is the
 * same page, a first one too: nothing calls the AI by itself, and the inbox
 * starts with the public board's jobs (`useBoardImport`). Coming from the
 * board (`from=board`), the board's search fills the draft, not run
 * (`useBoardCarryOver`), and its jobs join the inbox. Free scores are used
 * first by any Score; what is left shows by "Score jobs" and on a card's
 * Score.
 */
export default function JobsForYouView() {
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  // Callbacks that effects depend on read the latest words from here, so they keep their identity.
  const wordsRef = useRef({ t, text });
  wordsRef.current = { t, text };
  // One instance for the view: its record of what it wrote drives Back and the drawer's moves. Its writes
  // drop the board's keys, which a write made before the carry-over's own replace lands would keep.
  const jobsUrl = useJobsUrlState({ dropKeys: CARRY_OVER_KEYS });
  const { state, setFilters, setSort, setTab, closeJobIfShowing, replaceJobIfShowing } = jobsUrl;
  const { status, error: statusError, refresh: refreshStatus } = useSearchStatus();
  const draft = useSearchDraft();
  const boardCarryOver = useBoardCarryOver(draft, jobsUrl);
  const { markSeen, hide, unhide, toggleSave, applyState, unmarkApplied } = useJobStateActions();
  const savedSearches = useSavedSearches({ flush: draft.flush });
  const scoreSettings = useScoreSettings();
  /** The public board's size, for the header (nothing while it loads or when it fails). */
  const boardStats = useBoardStats();
  const { cache, mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();

  /** "Build from my profile" was refused for the balance (402): a toast with the top-up action. */
  const [buildFunds, setBuildFunds] = useState<InsufficientFundsInfo | null>(null);
  /** Why "Build from my profile" failed otherwise (busy, the AI model down, ...): a toast with Try again. */
  const [inboxBuildError, setInboxBuildError] = useState<unknown>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  /** The draft save failure whose toast was closed: a later failure (a new error) shows again. */
  const [dismissedSaveError, setDismissedSaveError] = useState<unknown>(null);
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
  /** The toolbar's "Score jobs": where focus goes once a cancelled run's row is gone. */
  const scoreJobsButtonRef = useRef<HTMLButtonElement | null>(null);
  /** The progress area: where that focus goes without the toolbar (the list not loaded yet). */
  const progressAreaRef = useRef<HTMLDivElement | null>(null);
  /**
   * A cancel moves focus once it succeeded and its confirmation (a paid
   * run's) has closed, so focus never lands while the page is hidden.
   */
  const cancelFocusRef = useRef({ succeeded: false, confirming: false });
  /** The last job that left All here (hidden, or marked applied where its confirmation could not be seen). */
  const [undo, setUndo] = useState<UndoTarget | null>(null);
  /** Jobs the drawer showed (so marked seen). */
  const [seenInDrawer, setSeenInDrawer] = useState<ReadonlySet<string>>(() => new Set());
  /** Jobs hidden in this visit and not unhidden since, and jobs marked applied: see `useDrawerStack`. */
  const [hiddenHere, setHiddenHere] = useState<ReadonlySet<string>>(() => new Set());
  const [appliedHere, setAppliedHere] = useState<ReadonlySet<string>>(() => new Set());
  /**
   * A card that left a stacked list from its own controls (hidden, or marked
   * applied in its panel): focus moves once its stack shows another job, or
   * is gone.
   */
  const leaveFocusRef = useRef<{ postingId: string; key: string; cell: number; label: string } | null>(null);
  /** The list's area, where that focus is found. */
  const feedListRef = useRef<HTMLDivElement | null>(null);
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

  const results = useJobsResults(state, { enabled: state.tab === "jobs" });
  const { feed, stacks, showInstead, items, cardItems, hasFilters } = results;
  const { drawerJob, drawerFallback, renderStackBar } = useDrawerStack({
    job: state.job,
    replaceJobIfShowing,
    results,
    // With "Hide viewed", a job the drawer showed (so seen) stays in its stack while the drawer is open.
    keep: {
      hideViewed: state.view === "all" && Boolean(state.filters.hideViewed),
      seen: seenInDrawer,
      hidden: hiddenHere,
      applied: appliedHere,
    },
  });

  const revalidateDetails = useCallback(() => mutate((key) => isPostingKey(key)), [mutate]);

  /** The jobs on screen, for the titles a run summary names. */
  const itemsRef = useRef<FeedItem[]>([]);

  /** Opens the score dialog on `postingIds`. */
  const openScoreDialog = useCallback((postingIds: string[]) => {
    setScoreDialog((current) => ({ seq: (current?.seq ?? 0) + 1, postingIds }));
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

  /** A job's own Score: queued at once, followed in the queue like any run (it may take a free score). */
  const cardScoring = useCardScoring({
    onQueued: (response) => {
      followMatchRun(response.run);
      void refreshStatus();
    },
  });
  const { score: scoreCard, isRequesting: isScoreRequesting, errorOf: scoreErrorOf, clearResolved } = cardScoring;

  /** A search ended and its final list is loading: an empty list still says "Searching", not "No jobs found". */
  const [searchResultsLoading, setSearchResultsLoading] = useState(false);
  /** A search was started and its list is on its way: until then All still holds the last search's jobs. */
  const [newListLoading, setNewListLoading] = useState(false);
  /** The reload that follows a start has settled: `newListLoading` ends once the feed is not loading either. */
  const [newListRequested, setNewListRequested] = useState(false);
  const searchRun = useSearchRun({
    flush: draft.flush,
    onProgress: () => {
      // The run's jobs are written as the sites answer: reload the list as it grows. The stacks'
      // loaded batches wait for the run's end.
      void revalidateFeeds(mutate, { stackBatches: false });
    },
    onFinished: (run: SearchRun) => {
      setSearchResultsLoading(true);
      void revalidateFeeds(mutate).finally(() => setSearchResultsLoading(false));
      void refreshStatus();
      void draft.refresh();
      setSearchSummary(run);
      setSummaryFiltered(hasFilters);
      // The run auto-score queued, followed by id (it may end before the next list).
      if (run.autoScore?.status === "queued" && run.autoScore.matchRunId) adoptMatchRun(run.autoScore.matchRunId);
    },
  });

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

  // The inbox starts with the public board's jobs: a visitor's search, or the latest ones for an empty inbox.
  // It waits for the latest search run (loaded or failed), so a first search still running is known.
  const boardImport = useBoardImport({
    ready: Boolean(status) && !searchRun.isLoading && (boardCarryOver.applied || draft.error !== undefined),
    hasPreviousSearch: Boolean(status?.hasPreviousSearch),
    searchActive: searchRun.isActive,
    boardSearch: boardCarryOver.boardSearch,
  });
  /** Free scores left: any Score uses them first (an older backend says nothing: none shown). */
  const freeScoresLeft = status?.freeScoresLeft ?? 0;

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
      const { t: words, text: jobsText } = wordsRef.current;
      const charged = words("jobSearchBar.charged", { amount: formatCurrency(costCents, jobsText.locale) });
      if (added > 0) showSnackbar(words("view.buildAdded", { count: added, charged }), "success");
      else showSnackbar(words("view.buildNone", { charged }), "info");
      return true;
    },
    [showSnackbar]
  );

  // URL and draft: a URL without filters and sort takes the draft's when
  // the draft loads, and again after every navigation to it (the nav's
  // link to the bare page, Back), unless the view's own write made it bare
  // (Clear all, the last chip removed, the sort set back to the default,
  // before the draft loaded or after): that is saved as no filters. A card
  // opened, a tab changed or a missing job's drawer closed change no
  // filters, so a bare URL they write while the draft loads (or before Try
  // again loads it) still takes the draft's. Any other URL wins and is
  // mirrored into the draft (debounced PUT), so a saved search captures
  // what is on screen. From the job board, `useBoardCarryOver` writes both
  // the draft and the URL (keeping the filters the board cannot carry), so
  // the first seeding is its own.
  // Stored filters are normalized first (a legacy `matchTier` becomes
  // `matchTiers`; `sources` has no URL key, so mirroring drops it).
  const { setFiltersAndSort } = draft;
  const { isOwnFiltersChange } = jobsUrl;
  const urlSeededRef = useRef(false);
  useEffect(() => {
    const current = draftRef.current;
    if (!draftLoaded || !current) return;
    const firstSeeding = !urlSeededRef.current;
    urlSeededRef.current = true;
    if (firstSeeding && boardCarryOver.active) return;
    const bare = state.sort === "found" && Object.keys(state.filters).length === 0;
    if (bare && !isOwnFiltersChange()) {
      setFilters(normalizeFilters(current.filters));
      setSort(current.sort);
      return;
    }
    setFiltersAndSort(state.filters, state.sort);
  }, [draftLoaded, state.filters, state.sort, setFilters, setSort, setFiltersAndSort, isOwnFiltersChange, boardCarryOver.active]);

  /**
   * Starts a search run of the draft (it scores nothing by itself: auto-score
   * does, when it is on). `savedSearch`: the draft was just replaced by a
   * saved search, so a run already going on is not its run.
   */
  const startSearch = async (options: StartSearchRunRequest = {}, savedSearch = false) => {
    setNotice(null);
    setSearchSummary(null);
    // The list still holds the last search's jobs until the new search's list arrives.
    setNewListLoading(true);
    try {
      await searchRun.start(options);
      // All shows the jobs of the newest search: the list fills as the search finds jobs, and the
      // counts and facets follow.
      void revalidateFeeds(mutate).finally(() => setNewListRequested(true));
      // The board's toast asked for this: it closes, Undo included (a run cannot be undone). A refused
      // start ran nothing: the toast keeps its Undo.
      boardCarryOver.dismiss();
    } catch (err) {
      const code = getJobsErrorCode(err);
      // The search running elsewhere is the newest: All follows it, and keeps the old jobs hidden until then.
      if (code === "SEARCH_IN_PROGRESS") void revalidateFeeds(mutate).finally(() => setNewListRequested(true));
      else setNewListLoading(false);
      setNotice({
        severity: code === "SEARCH_IN_PROGRESS" || code === "LOCATION_REQUIRED" ? "info" : "error",
        message:
          savedSearch && code === "SEARCH_IN_PROGRESS"
            ? t("view.searchRunning")
            : getJobsErrorMessage(err, t("view.startFailed"), text),
      });
    }
  };

  // A newer reload of the feed makes SWR drop the post-start request, whose promise still settles: the old
  // page stays in the cache until no request is loading.
  useEffect(() => {
    if (!newListLoading || !newListRequested || feed.isValidating) return;
    setNewListLoading(false);
    setNewListRequested(false);
  }, [newListLoading, newListRequested, feed.isValidating]);

  const handleSuggest = (request: string) => draft.suggest(request);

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
          showSnackbar(t("buildMessages.noSearches"), "info");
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
      try {
        const applied = await savedSearches.apply(saved.id);
        if (state.tab !== "jobs") setTab("jobs");
        setFilters(normalizeFilters(applied.filters));
        setSort(applied.sort);
        // Neither the saved search nor the draft had a Location: the run would be refused.
        if ((applied.locations ?? []).length === 0) {
          setNotice({ severity: "info", message: text.t("errors.locationRequired") });
          return;
        }
      } catch (err) {
        setNotice({
          severity: "error",
          message: getJobsErrorMessage(err, t("view.loadSavedFailed"), text),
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
    showSnackbar(t("view.searchSaved"), "success");
  };

  const deleteSavedSearch = (saved: SavedJobSearch) => {
    savedSearches
      .remove(saved.id)
      .catch((err: unknown) =>
        showSnackbar(getJobsErrorMessage(err, t("view.deleteSavedFailed"), text), "error")
      );
  };

  /**
   * Hides a job with an undo. A stack showing it shows the job that takes
   * its place (and keeps showing that one if the job comes back); hidden
   * from its card (`fromCard`), focus then moves to that job's Hide button,
   * or to the first control of the next card when the stack is gone.
   */
  /**
   * A job leaves All from its own card: a stack showing it shows the job
   * that takes its place (and keeps showing that one if the job comes back);
   * with `moveFocus`, focus then moves to the same action on that job, or to
   * the first control of the next card when the stack is gone.
   */
  const leaveList = useCallback(
    (item: FeedItem, kind: UndoTarget["kind"], moveFocus: boolean) => {
      const stack = showInstead(item.postingId);
      leaveFocusRef.current =
        stack && moveFocus
          ? { postingId: item.postingId, key: stack.key, cell: stack.cell, label: wordsRef.current.t(NEXT_FOCUS_LABEL_KEY[kind]) }
          : null;
    },
    [showInstead]
  );

  /** Hides a job with an undo (`leaveList`; from its card, `fromCard`, focus moves on). */
  const handleHide = useCallback(
    (item: FeedItem, fromCard = false) => {
      setUndo({ kind: "hidden", item });
      // Hidden: it leaves the drawer's stack too (see `useDrawerStack`).
      setHiddenHere((current) => toggled(current, item.postingId, true));
      leaveList(item, "hidden", fromCard);
      hide(item.postingId).catch((err: unknown) => {
        leaveFocusRef.current = null;
        setUndo((current) => (current?.kind === "hidden" && current.item.postingId === item.postingId ? null : current));
        showSnackbar(
          getJobsErrorMessage(err, wordsRef.current.t("view.hideFailed"), wordsRef.current.text),
          "error"
        );
      });
    },
    [hide, showSnackbar, leaveList]
  );
  const hideFromCard = useCallback((item: FeedItem) => handleHide(item, true), [handleHide]);

  useEffect(() => {
    const pending = leaveFocusRef.current;
    if (!pending || !stacks) return;
    const cell = stacks.findIndex((stack) => stack.key === pending.key);
    // Not replaced yet: the stack still shows the job that left.
    if (cell !== -1 && stacks[cell].items[stacks[cell].index]?.postingId === pending.postingId) return;
    leaveFocusRef.current = null;
    const cells = feedListRef.current?.querySelectorAll<HTMLElement>("ul > li");
    if (!cells || cells.length === 0) return;
    if (cell !== -1) {
      cells[cell]?.querySelector<HTMLElement>(`button[aria-label='${pending.label.replace(/'/g, "\\'")}']`)?.focus();
      return;
    }
    cells[Math.min(pending.cell, cells.length - 1)].querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [stacks]);

  const handleUnhide = useCallback(
    (item: FeedItem) => {
      setHiddenHere((current) => toggled(current, item.postingId, false));
      unhide(item.postingId).catch((err: unknown) => {
        setHiddenHere((current) => toggled(current, item.postingId, true));
        showSnackbar(
          getJobsErrorMessage(err, wordsRef.current.t("view.restoreFailed"), wordsRef.current.text),
          "error"
        );
      });
    },
    [unhide, showSnackbar]
  );

  /**
   * The panel already recorded `applied`: its state shows everywhere at
   * once, then the feeds and the detail refetch. In All the job leaves the
   * list (`leaveList`); answered on its card (`onCard`), focus moves on as
   * after a hide, unless the user moved it out of the list meanwhile.
   */
  const handleApplied = useCallback(
    (item: FeedItem, appliedState: JobState, onCard: boolean) => {
      const applied = appliedState.appliedAt !== null;
      setAppliedHere((current) => toggled(current, item.postingId, applied));
      if (applied && state.view === "all") {
        const active = document.activeElement;
        const focusHere = !active || active === document.body || Boolean(feedListRef.current?.contains(active));
        leaveList(item, "applied", onCard && focusHere);
      }
      void applyState(item.postingId, appliedState);
      void revalidateDetails();
    },
    [applyState, revalidateDetails, leaveList, state.view]
  );

  /** "Did you apply?" per job, shared by its card and the drawer. */
  const applyQuestions = useApplyQuestions({
    // The cards on screen: the feed keeps its last page while another tab shows.
    items: state.tab === "jobs" && status ? cardItems : NO_CARDS,
    drawerPostingId: drawerJob,
    onApplied: handleApplied,
    // Its card left the list (All) under "Marked as applied", or its panel had gone: a toast with Undo says it.
    onAppliedUnseen: (item, applicationId) => setUndo({ kind: "applied", item, applicationId }),
  });
  const { forgetApplied } = applyQuestions;

  /** "Mark as not applied", and the Undo of "Marked as applied": the job comes back to All. */
  const handleUnmarkApplied = useCallback(
    (item: FeedItem) => {
      setAppliedHere((current) => toggled(current, item.postingId, false));
      forgetApplied(item.postingId);
      unmarkApplied(item.postingId).catch((err: unknown) => {
        setAppliedHere((current) => toggled(current, item.postingId, true));
        showSnackbar(
          getJobsErrorMessage(err, wordsRef.current.t("view.unmarkFailed"), wordsRef.current.text),
          "error"
        );
      });
    },
    [unmarkApplied, forgetApplied, showSnackbar]
  );

  /** Undo of an answer that made the job's application: the application goes too, then the job comes back to All. */
  const handleUndoApplied = useCallback(
    (item: FeedItem, applicationId: string) => {
      deleteApplication(applicationId).then(
        () => {
          // The next answer records a new application.
          forgetApplied(item.postingId, true);
          void mutate(APPLICATIONS_KEY);
          void mutate(SAVED_JOBS_KEY);
          void mutate(isCvListKey);
          handleUnmarkApplied(item);
        },
        (err: unknown) =>
          showSnackbar(
            getJobsErrorMessage(err, wordsRef.current.t("view.undoFailed"), wordsRef.current.text),
            "error"
          )
      );
    },
    [forgetApplied, handleUnmarkApplied, mutate, showSnackbar]
  );

  const handleUndo = () => {
    const target = undo;
    setUndo(null);
    if (target?.kind === "hidden") handleUnhide(target.item);
    else if (target?.kind === "applied") {
      if (target.applicationId) handleUndoApplied(target.item, target.applicationId);
      else handleUnmarkApplied(target.item);
    }
  };

  const startMatch = async (selection: ScoreSelection, options: StartMatchRunOptions) => {
    await matchRuns.start(selection, options);
    // Its jobs are waiting now: their cards say so instead of offering Score. It may have taken free scores.
    void revalidateFeeds(mutate);
    void revalidateDetails();
    void refreshStatus();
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
        showSnackbar(getJobsErrorMessage(err, t("view.cancelFailed"), text), "error")
      )
      .finally(() =>
        setCancellingRunIds((current) => new Set(Array.from(current).filter((runId) => runId !== run.id)))
      );
  };

  /** A free run is cancelled at once (it gives its free scores back); a paid one is confirmed first. */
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
        onMarkApplied={(target) => applyQuestions.open(target, inDrawer ? "drawer" : "card")}
        onUnmarkApplied={handleUnmarkApplied}
        applyPanelOpen={applyQuestions.isOpen(item.postingId, inDrawer ? "drawer" : "card")}
        onRescore={inDrawer ? scoreJob : undefined}
        scoring={{
          onScore: (target) => void scoreCard(target),
          requesting: isScoreRequesting(item.postingId),
          error: scoreErrorOf(item.postingId),
          onAddDescription: setDescribeTarget,
          describing: describeTarget?.postingId === item.postingId,
          freeScoresLeft,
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
      handleUnmarkApplied,
      scoreJob,
      scoreCard,
      isScoreRequesting,
      scoreErrorOf,
      describeTarget,
      freeScoresLeft,
      closeJobIfShowing,
    ]
  );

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
        // Only All is filtered: the other tabs' choices cover the whole tab.
        filters: filtersInView(state.filters, state.view),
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

  /** The drawer's stack bar: its arrows wait while "Did you apply?" is open for the job it shows. */
  const drawerStackBar = renderStackBar(
    drawerJob !== null && applyQuestions.isOpen(drawerJob, "drawer") ? t("view.drawerStackLocked") : undefined
  );

  const searching = searchRun.isActive || searchRun.starting || searchResultsLoading;
  /**
   * The list holds the newest search's jobs only, shown as they are found: the last one's are not shown while
   * the new search starts or its list is on its way, and while it goes on an empty list says it is searching,
   * whatever the filters (more jobs may still come).
   */
  const listSearching = searchRun.starting || newListLoading || (searching && items.length === 0);
  // A job scored from its card reports only what went wrong: its card shows the rest.
  const matchSummaries = matchRuns.finished.filter(
    (run) => run.lane === "bulk" || run.status !== "completed" || run.scored === 0 || run.skipped.length > 0
  );

  const renderCardApplyPanel = (item: FeedItem) => {
    const question = applyQuestions.panelProps(item, "card");
    return question ? <ApplyPanel item={item} {...question} /> : undefined;
  };

  /** The All view with no jobs and no filters (the list says the other empty states itself). */
  const renderEmptyAll = (): EmptyStateProps => {
    if (searching) {
      return {
        icon: <TravelExploreIcon />,
        title: t("view.searchingTitle"),
        description: t("view.searchingDescription"),
      };
    }
    // All holds the newest search's jobs, and this one ended without any.
    if (searchRun.run?.status === "failed") {
      return {
        icon: <SearchOffIcon />,
        title: t("view.failedTitle"),
        description: t("view.failedDescription"),
      };
    }
    if (status?.hasPreviousSearch) {
      // Every job found may be hidden: they are not lost.
      return (feed.counts?.hidden ?? 0) > 0
        ? {
            icon: <SearchOffIcon />,
            title: t("view.allHiddenTitle"),
            description: t("view.allHiddenDescription"),
          }
        : { icon: <SearchOffIcon />, title: t("view.noJobsTitle"), description: t("view.noJobsDescription") };
    }
    return {
      icon: <TravelExploreIcon />,
      title: t("view.startTitle"),
      description: t("view.startDescription"),
      action: draft.queries.length === 0 ? { label: t("view.buildFromProfile"), onClick: buildIntoEditor } : undefined,
    };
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
  const renderInbox = (list: React.ReactNode) => (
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
                  {t("view.tryAgain")}
                </Button>
              )
            }
          >
            {describeBuildError(inboxBuildError, t, text)}
          </Toast>
        )}
        {boardImport.failed && (
          <Toast severity="info" onClose={boardImport.dismissFailed}>
            {t("boardImport.failed")}
          </Toast>
        )}
        {draft.error !== undefined && !draftLoaded && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void draft.refresh()}>
                {t("view.tryAgain")}
              </Button>
            }
          >
            {t("view.loadSearchesFailed")}
          </Alert>
        )}
        {draft.saveError !== null &&
          draft.saveError !== dismissedSaveError &&
          // Without an account no save can work: sending it again would fail the same way.
          (getJobsErrorCode(draft.saveError) === "ACCOUNT_NOT_FOUND" ? (
            <Toast severity="error" onClose={() => setDismissedSaveError(draft.saveError)}>
              {text.t("errors.accountNotFound")}
            </Toast>
          ) : (
            <Toast severity="warning" onClose={() => setDismissedSaveError(draft.saveError)}>
              {t("view.changesNotSaved")}
            </Toast>
          ))}
      </Box>
      {list}
    </Box>
  );

  /** The page around the results' parts: the list in the inbox, the drawer, and the filters panel on its left. */
  const renderPage = ({
    list,
    overlays,
    filters,
  }: {
    list: React.ReactNode;
    overlays: React.ReactNode;
    filters: JobFiltersProps;
  }) => (
    <Box sx={{ height: "100%", overflow: "auto", bgcolor: "background.default" }}>
      {/* The filters are for the Jobs tab's list: the panel closes on Saved searches and opens again on Jobs. */}
      <JobFiltersPanel {...filters} open={filters.open && state.tab === "jobs"}>
        <Page>
          <PageHeader
            title={t("view.title")}
            description={
              <>
                {t("view.description")}
                {/* About Curri's whole board, not this list. */}
                {boardStats && (
                  <Box component="span" sx={{ display: "block", mt: 0.5 }}>
                    {t("view.boardLine", { stats: openJobsText(boardStats, text) })}
                  </Box>
                )}
              </>
            }
          />

          <Tabs
            value={state.tab}
            onChange={(_event, next: JobsTab) => setTab(next)}
            variant="scrollable"
            aria-label={t("view.sections")}
            sx={{ borderBottom: 1, borderColor: "divider" }}
          >
            <Tab value="jobs" label={t("view.jobsTab")} id={tabId("jobs")} aria-controls={panelId("jobs")} />
            <Tab
              value="searches"
              label={t("view.savedSearchesTab", { count: savedSearches.savedSearches.length })}
              id={tabId("searches")}
              aria-controls={panelId("searches")}
            />
          </Tabs>

          {boardCarryOver.notice && (
            // With Undo it stays (the old draft is not lost by looking away) until closed, used or the draft changes;
            // without it, it closes by itself. Undo hides while a search starts (the draft it sends must not change)
            // and comes back if the start fails.
            <Toast
              severity="success"
              onClose={boardCarryOver.dismiss}
              autoHideDuration={boardCarryOver.notice.undo ? null : undefined}
              action={
                boardCarryOver.notice.undo &&
                !searchRun.starting && (
                  <Button size="small" color="inherit" onClick={boardCarryOver.notice.undo}>
                    {t("view.undo")}
                  </Button>
                )
              }
            >
              {boardCarryOver.notice.message}
            </Toast>
          )}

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
                jobTitleOf={jobTitleOf}
                onScoreRemaining={openScoreChoices}
                // "Change" opens the options of the toggle in the search bar, so only while the bar is there.
                onChangeAutoScore={status ? openAutoScoreFrom : undefined}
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
                        {t("view.tryAgain")}
                      </Button>
                    }
                  >
                    {t("view.loadFailed")}
                  </Alert>
                ) : (
                  <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                    <CircularProgress aria-label={t("view.loading")} />
                  </Box>
                ))}
              {status && renderInbox(list)}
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
              saveAction={renderSaveSearch({ label: t("view.saveCurrentSearch") })}
            />
          </TabPanel>
        </Page>
      </JobFiltersPanel>

      {overlays}

      <PostingDescriptionDialog
        open={describeTarget !== null}
        title={t("view.addDescriptionTitle")}
        submitLabel={t("view.saveAndScore")}
        onSave={saveDescriptionAndScore}
        onClose={() => setDescribeTarget(null)}
      />

      {scoreDialog && (
        <ScoreMatchesDialog
          key={scoreDialog.seq}
          postingIds={scoreDialog.postingIds}
          choices={scoreDialog.choices}
          onStart={startMatch}
          // The free scores left by Score jobs and on the cards are read again too.
          onEstimateOutdated={() => void refreshStatus()}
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
            ? t("view.cancelTitle", { count: shownCancelTarget.total })
            : ""
        }
        // The sentence describes the dialog, so it is announced with the title.
        subtitle={
          shownCancelTarget?.total === 1
            ? t("view.cancelSubtitleOne")
            : t("view.cancelSubtitleMany")
        }
        actions={
          <>
            <Button onClick={() => setCancelTarget(null)}>{t("view.keepWaiting")}</Button>
            <Button variant="contained" autoFocus onClick={() => cancelTarget && cancelRun(cancelTarget, true)}>
              {t("view.cancelScoring")}
            </Button>
          </>
        }
      />

      {undo && (
        // In the toast stack with the other notices; Undo only lasts a while (it stays while hovered or focused).
        <Toast
          key={`${undo.kind}:${undo.item.postingId}`}
          autoHideDuration={TOAST_DURATION_MS}
          onClose={() => setUndo(null)}
          action={
            <Button size="small" onClick={handleUndo}>
              {t("view.undo")}
            </Button>
          }
        >
          {undo.kind === "hidden"
            ? t("view.hiddenToast", { title: undo.item.job.title })
            : t("view.appliedToast", { title: undo.item.job.title })}
        </Toast>
      )}
    </Box>
  );

  return (
    <JobsResults
      url={jobsUrl}
      results={results}
      drawerJob={drawerJob}
      drawerFallback={drawerFallback}
      renderActions={renderActions}
      renderOverlay={renderCardApplyPanel}
      onRescore={(item) => openScoreDialog([item.postingId])}
      stateChips={(item) => <JobStateChips state={item.state} />}
      scoreAction={
        <ScoreMatchesButton
          buttonRef={scoreJobsButtonRef}
          onClick={() => openScoreChoices()}
          busy={matchRuns.starting}
          disabled={!feed.data || feed.total === 0}
          freeScoresLeft={freeScoresLeft}
        />
      }
      emptyAll={renderEmptyAll()}
      searching={listSearching}
      // The board's jobs may be on their way: the list waits for them before any empty state.
      jobsComing={boardImport.pending}
      listRef={feedListRef}
      stackBar={drawerStackBar}
      onSeen={handleDrawerSeen}
      onScore={scoreJob}
      onAddDescription={setDescribeTarget}
      scoreRequesting={drawerJob !== null && isScoreRequesting(drawerJob)}
      describing={describeTarget !== null && describeTarget.postingId === drawerJob}
      renderApplyPanel={renderDrawerApplyPanel}
    >
      {renderPage}
    </JobsResults>
  );
}
