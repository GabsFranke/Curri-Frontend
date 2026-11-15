"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import { JobCard, JobCardGrid, JobCardStack, JobListAttribution, Pagination } from "@/components/jobs";
import Toast from "@/components/common/Toast";
import EmptyState, { type EmptyStateProps } from "@/components/ui/EmptyState";
import { useSnackbar } from "@/hooks/useSnackbar";
import { REDUCED_MOTION } from "@/lib/motion";
import { getApiErrorStatus, getJobsErrorMessage, scoreNotice } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { FeedItem } from "@/types/jobs.types";
import type { JobsResults as JobsResultsData } from "../hooks/useJobsResults";
import type { useJobsUrlState } from "../hooks/useJobsUrlState";
import { feedKey, useFeedFacets } from "../hooks/useJobsFeed";
import ActionBar, { BOARD_BASE_CAP, cappedTotalLabel } from "./ActionBar";
import JobDetailDrawer from "./JobDetailDrawer";
import JobFilterBar from "./JobFilterBar";
import type { FiltersReveal, JobFiltersProps } from "./JobFiltersPanel";
import StackBatchLoader from "./StackBatchLoader";
import StatusViewTabs, { statusViewTabId } from "./StatusViewTabs";

/** A notice that takes the place of the cards rises in as they fade out. */
const emptyStateIn = keyframes`
  from { opacity: 0; transform: translateY(6px); }
`;

const emptyStateSx = (theme: Theme) => ({
  animation: `${emptyStateIn} ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}`,
  [REDUCED_MOTION]: { animation: "none" },
});

/** Id of the job list, controlled by the status view tabs. */
const FEED_LIST_ID = "jobs-feed-list";
/** Id of the filters panel, controlled by the Filters button. */
const FILTERS_PANEL_ID = "jobs-filters-panel";

interface FiltersPanelState {
  open: boolean;
  /** The category a toolbar chip asked for: the panel shows its group. */
  reveal: FiltersReveal | null;
}

type JobsUrl = ReturnType<typeof useJobsUrlState>;

export interface JobsResultsProps {
  /** The view's one `useJobsUrlState` (its state and writes). */
  url: Pick<JobsUrl, "state" | "setFilters" | "setSort" | "setView" | "setPage" | "openJob" | "closeJob">;
  /** `useJobsResults` for the same state. */
  results: JobsResultsData;
  /** The job the drawer shows (`useDrawerStack`), null while it is closed. */
  drawerJob: string | null;
  /** The list's item of that job, shown until its detail loads. */
  drawerFallback?: FeedItem;
  /** A job's action row, on its card or (`inDrawer`) in the drawer. */
  renderActions: (item: FeedItem, inDrawer: boolean) => React.ReactNode;
  /** Covers a card (e.g. the "Did you apply?" panel); nothing without it. */
  renderOverlay?: (item: FeedItem) => React.ReactNode;
  /** "Re-score" next to a card's "Score may be outdated" chip. */
  onRescore?: (item: FeedItem) => void;
  /** A card's state chips (`JobStateChips`). */
  stateChips?: (item: FeedItem) => React.ReactNode;
  /** The end of the action bar (e.g. "Score jobs"). */
  scoreAction?: React.ReactNode;
  /** What the All view says when it is empty with no filters (the other views say their own). */
  emptyAll: EmptyStateProps;
  /**
   * Jobs may still be coming into the All view (the board's jobs on their
   * way): while it is empty it says it is loading, whatever the filters,
   * instead of an empty state.
   */
  jobsComing?: boolean;
  /**
   * A search is running, or its jobs are on their way: the All view shows
   * `emptyAll` in place of its jobs, whatever the filters, as the jobs on
   * screen would be another search's.
   */
  searching?: boolean;
  /** A card's own page: its title becomes that link, and a plain click still opens the drawer. */
  cardHref?: (item: FeedItem) => string;
  /** A page's own URL: the page numbers become links, and a plain click still changes the page in place. */
  pageHref?: (page: number) => string;
  /** What a failed list request says (never the server's own text); `getJobsErrorMessage` by default. */
  describeError?: (error: unknown, fallback: string) => string;
  /** The list's box, holding the cards' cells. */
  listRef?: React.Ref<HTMLDivElement>;
  /** The drawer's stack bar (`useDrawerStack().renderStackBar`). */
  stackBar?: React.ReactNode;
  /** The drawer showed an unseen job (`JobDetailDrawer`); the public board has none. */
  onSeen?: (postingId: string) => void;
  /** The drawer's "See how you match" (`JobDetailDrawer`). */
  onScore?: (item: FeedItem) => void;
  /** The drawer's "Add description and score" (`JobDetailDrawer`). */
  onAddDescription?: (item: FeedItem) => void;
  /** The drawer's job has its own Score on its way. */
  scoreRequesting?: boolean;
  /** The dialog `onAddDescription` opened for the drawer's job is open. */
  describing?: boolean;
  /** The drawer job's "Did you apply?" panel. */
  renderApplyPanel?: (item: FeedItem) => React.ReactNode;
  /**
   * Places the parts in the page: `list` (status tabs, filter bar, action
   * bar, cards, credit line and pages), `overlays` (the job drawer, which
   * stays mounted wherever the list is not shown) and `filters`, the props
   * of the filters panel the page wraps itself in (`JobFiltersPanel`, on
   * the page's left).
   */
  children: (parts: { list: React.ReactNode; overlays: React.ReactNode; filters: JobFiltersProps }) => React.ReactNode;
}

/**
 * The results of the jobs view, shared by the signed-in inbox and the
 * public board: the status tabs, the filter bar and the filters panel, the
 * action bar, the cards (stacked by company in the All view, with each
 * stack's batches), the empty and failure states, the credit line, the
 * pages, and the job drawer. The caller's hooks hold the URL state
 * (`useJobsUrlState`), the list (`useJobsResults`) and the drawer's job and
 * stack (`useDrawerStack`); what only one of them has comes in as slots.
 */
export default function JobsResults({
  url,
  results,
  drawerJob,
  drawerFallback,
  renderActions,
  renderOverlay,
  onRescore,
  stateChips,
  scoreAction,
  emptyAll,
  jobsComing = false,
  searching = false,
  cardHref,
  pageHref,
  describeError: describeErrorProp,
  listRef,
  stackBar,
  onSeen,
  onScore,
  onAddDescription,
  scoreRequesting,
  describing,
  renderApplyPanel,
  children,
}: JobsResultsProps) {
  const { state, setFilters, setSort, setView, setPage, openJob, closeJob } = url;
  const { feedQuery, feed, stackListId, feedStacks, stacks, items, cardItems, hasFilters } = results;
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  // `handleNotFound` keeps its identity: it reads the latest words from here.
  const textRef = useRef(text);
  textRef.current = text;
  const describeError = describeErrorProp ?? ((error: unknown, fallback: string) => getJobsErrorMessage(error, fallback, text));
  const { showSnackbar } = useSnackbar();

  /**
   * The list's failure toast was closed. Kept while the list keeps failing:
   * SWR retries and revalidates on focus, each failure a new error.
   */
  const [feedErrorDismissed, setFeedErrorDismissed] = useState(false);
  const [filtersPanel, setFiltersPanel] = useState<FiltersPanelState>({ open: false, reveal: null });
  /** The filters panel is open or still closing (its counts stay until it is gone). */
  const [filtersShown, setFiltersShown] = useState(false);
  // Only All is filtered: the panel waits outside it.
  const filtersOpen = filtersPanel.open && state.view === "all";

  // A closed list failure toast shows again once the list loaded, or for another list.
  const feedFailing = Boolean(feed.error);
  useEffect(() => {
    if (!feedFailing) setFeedErrorDismissed(false);
  }, [feedFailing]);
  useEffect(() => {
    setFeedErrorDismissed(false);
  }, [feedQuery]);
  // The public board's latest jobs cut to the newest ones: the count says so, so it never reads as the whole
  // board (a search keeps its plain count; the inbox never has `baseCapped`).
  const board = feed.data && "baseCapped" in feed.data ? feed.data : undefined;
  const baseCapped = Boolean(board?.baseCapped) && !feedQuery.q?.length;
  const totalLabel = board && baseCapped ? cappedTotalLabel(feed.total, hasFilters, board.baseTotal, t) : undefined;
  /** The board's search, carried by its feed query (the inbox has none): the salary options are for its Location. */
  const boardSearch = useMemo(() => ({ q: feedQuery.q, where: feedQuery.where }), [feedQuery.q, feedQuery.where]);
  /** The facets also take the list's remote filter, so the board searches for them what it searched for the list. */
  const facetsSearch = useMemo(
    () => (feedQuery.remote ? { ...boardSearch, remote: feedQuery.remote } : boardSearch),
    [boardSearch, feedQuery.remote]
  );
  // Facets load only while the filters panel is shown.
  const { facets } = useFeedFacets(filtersOpen || filtersShown ? state.view : null, facetsSearch);

  const handleNotFound = useCallback(() => {
    showSnackbar(textRef.current.t("errors.jobNotFound"), "info");
    closeJob();
  }, [showSnackbar, closeJob]);

  const renderDrawerActions = useCallback((item: FeedItem) => renderActions(item, true), [renderActions]);

  const feedJobs = useMemo(() => cardItems.map((item) => item.job), [cardItems]);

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
        scoreOutdated={notice === "outdated"}
        updating={notice === "updating"}
        outdatedReason={item.outdatedReason}
        hasCustomDescription={item.state.hasCustomDescription}
        shortDescriptionNote={text.t("shortDescriptionNotScored")}
        onRescore={onRescore && (() => onRescore(item))}
        stateChips={stateChips?.(item)}
        onClick={() => openJob(item.postingId)}
        href={cardHref?.(item)}
        actions={<React.Fragment key={item.postingId}>{renderActions(item, false)}</React.Fragment>}
        overlay={renderOverlay?.(item)}
        header={header}
      />
    );
  };

  const renderEmptyFeed = (): EmptyStateProps => {
    // Before the filtered and empty states: the jobs they would talk about are not all here yet.
    if (jobsComing && state.view === "all") {
      return {
        icon: <CircularProgress size={24} />,
        title: t("jobsResults.loadingTitle"),
        description: t("jobsResults.loadingDescription"),
      };
    }
    if (state.page > 1 && feed.total > 0) {
      return {
        icon: <SearchOffIcon />,
        title: t("jobsResults.noPageTitle"),
        description: t("jobsResults.noPageDescription"),
        action: { label: t("jobsResults.backToFirstPage"), onClick: () => setPage(1) },
      };
    }
    if (hasFilters) {
      return {
        icon: <SearchOffIcon />,
        title: t("jobsResults.noMatchTitle"),
        description: t("jobsResults.noMatchDescription"),
        action: { label: t("jobsResults.clearFilters"), onClick: () => setFilters({}) },
      };
    }
    switch (state.view) {
      case "saved":
        return {
          icon: <BookmarkBorderIcon />,
          title: t("jobsResults.noSavedTitle"),
          description: t("jobsResults.noSavedDescription"),
        };
      case "applied":
        return {
          icon: <CheckCircleOutlineIcon />,
          title: t("jobsResults.noAppliedTitle"),
          description: t("jobsResults.noAppliedDescription"),
        };
      case "hidden":
        return {
          icon: <VisibilityOffOutlinedIcon />,
          title: t("jobsResults.noHiddenTitle"),
          description: t("jobsResults.noHiddenDescription"),
        };
      default:
        return emptyAll;
    }
  };

  const renderFeed = () => {
    const searchingAll = searching && state.view === "all";
    if (!searchingAll && feed.error && !feed.data) {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void feed.refresh()}>
              {t("jobsResults.tryAgain")}
            </Button>
          }
        >
          {describeError(feed.error, t("jobsResults.loadFailed"))}
        </Alert>
      );
    }
    // The request failed after a filter, sort or page change (or a refresh): the earlier list stays,
    // and the warning gives the reason, then says so; over an empty earlier list, the reason alone.
    // A refused request (4xx other than 429) fails again as it is, so it gets no Try again.
    const status = getApiErrorStatus(feed.error);
    const retryable = status === null || status === 429 || status >= 500;
    const retry = retryable ? (
      <Button color="inherit" size="small" onClick={() => void feed.refresh()} aria-label={t("jobsResults.tryAgainLabel")}>
        {t("jobsResults.tryAgain")}
      </Button>
    ) : undefined;
    // No cards to show: the grid stays mounted, empty, so the cards that were here fade out, and a notice follows it.
    const empty = searchingAll || (Boolean(feed.data) && items.length === 0);
    return (
      <>
        {!empty && feed.error && !feedErrorDismissed && (
          // Over the earlier results: a toast, so the list keeps its place.
          <Toast severity="warning" action={retry} onClose={() => setFeedErrorDismissed(true)}>
            {t("jobsResults.updateFailed", { error: describeError(feed.error, t("jobsResults.updateFailedFallback")) })}
          </Toast>
        )}
        <JobCardGrid
          loading={!empty && feed.isLoading && !feed.data}
          // The earlier search's cards while the new list is on its way.
          stale={Boolean(feed.data) && !feed.dataIsCurrent && feed.isValidating}
          aria-label={t("jobsResults.yourJobs")}
        >
          {empty
            ? null
            : stacks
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
        {empty &&
          (searchingAll ? (
            <EmptyState {...emptyAll} sx={emptyStateSx} />
          ) : feed.error ? (
            // An empty state would say why this list is empty, which the failed request could not tell:
            // the reason takes its place (inline, it is all there is to see).
            <Alert severity="warning" action={retry} sx={{ mb: 2 }}>
              {describeError(feed.error, t("jobsResults.loadListFailed"))}
            </Alert>
          ) : (
            <EmptyState {...renderEmptyFeed()} sx={emptyStateSx} />
          ))}
      </>
    );
  };

  const list = (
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
          setFiltersPanel((current) => ({ open: true, reveal: { category, key: (current.reveal?.key ?? 0) + 1 } }));
          setFiltersShown(true);
        }}
        onToggleFilters={() => {
          setFiltersPanel((current) => ({ open: !current.open, reveal: null }));
          setFiltersShown(true);
        }}
        filtersOpen={filtersOpen}
        filtersPanelId={FILTERS_PANEL_ID}
        sort={state.sort}
        onSortChange={setSort}
      />
      <ActionBar total={feed.data ? feed.total : null} totalLabel={totalLabel} scoreAction={scoreAction} />
      <Box id={FEED_LIST_ID} ref={listRef} role="tabpanel" aria-labelledby={statusViewTabId(state.view)}>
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
          unit={feed.data.stacks ? t("jobsResults.unitCompanies") : undefined}
          onPageChange={setPage}
          getPageHref={pageHref}
        />
      )}
    </Box>
  );

  // The page narrows beside the docked panel, which applies the filters as they change.
  const filters: JobFiltersProps = {
    id: FILTERS_PANEL_ID,
    open: filtersOpen,
    onClose: () => setFiltersPanel({ open: false, reveal: null }),
    onExited: () => setFiltersShown(false),
    filters: state.filters,
    onFiltersChange: setFilters,
    facets,
    total: feed.dataIsCurrent ? feed.total : null,
    newestOf: board && baseCapped ? (board.baseTotal ?? BOARD_BASE_CAP) : undefined,
    reveal: filtersPanel.reveal,
    boardSearch,
  };

  const overlays = (
    <>
      <JobDetailDrawer
        postingId={drawerJob}
        fallback={drawerFallback}
        onClose={closeJob}
        onSeen={onSeen}
        onNotFound={handleNotFound}
        renderActions={renderDrawerActions}
        onScore={onScore}
        onAddDescription={onAddDescription}
        scoreRequesting={scoreRequesting}
        describing={describing}
        renderApplyPanel={renderApplyPanel}
        stackBar={stackBar}
      />
    </>
  );

  return <>{children({ list, overlays, filters })}</>;
}
