"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  LinearProgress,
  Snackbar,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import type { AlertColor } from "@mui/material";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import TravelExploreIcon from "@mui/icons-material/TravelExplore";
import { EmptyState, FilterChips, JobCard, JobCardGrid, Pagination } from "@/components/jobs";
import { useSnackbar } from "@/hooks/useSnackbar";
import { searchJobs } from "@/lib/api/jobs";
import {
  getDegradedMessage,
  getJobsErrorCode,
  getJobsErrorMessage,
  isHttpUrl,
  jobKey,
  toJobRef,
} from "@/lib/jobs/jobUtils";
import { bottomNavHeight } from "@/styles/theme";
import type {
  DashboardSearchRequest,
  JobListing,
  JobRef,
  JobSearchFilters,
  JobSearchResponse,
  JobSort,
  MatchResponse,
  SavedJobSearch,
} from "@/types/jobs.types";
import ActionBar from "./jobs-for-you/components/ActionBar";
import FirstTimeCTA from "./jobs-for-you/components/FirstTimeCTA";
import JobCardActions from "./jobs-for-you/components/JobCardActions";
import QueryEditor from "./jobs-for-you/components/QueryEditor";
import SavedJobsTab from "./jobs-for-you/components/SavedJobsTab";
import SavedSearchesMenu from "./jobs-for-you/components/SavedSearchesMenu";
import SavedSearchesTab from "./jobs-for-you/components/SavedSearchesTab";
import ScoreMatchesButton from "./jobs-for-you/components/ScoreMatchesButton";
import ScoreMatchesDialog from "./jobs-for-you/components/ScoreMatchesDialog";
import { useJobMatching } from "./jobs-for-you/hooks/useJobMatching";
import {
  JOBS_PAGE_SIZE,
  jobSearchKey,
  mergeMatchesInto,
  useJobSearch,
} from "./jobs-for-you/hooks/useJobSearch";
import { useJobVisitState } from "./jobs-for-you/hooks/useJobVisitState";
import { normalizeQueries, useQueryBuilder } from "./jobs-for-you/hooks/useQueryBuilder";
import { useSavedJobs } from "./jobs-for-you/hooks/useSavedJobs";
import { useSavedSearches } from "./jobs-for-you/hooks/useSavedSearches";
import { useSearchStatus } from "./jobs-for-you/hooks/useSearchStatus";

type TabId = "results" | "saved-jobs" | "saved-searches";

/** What the Search Results tab shows. */
export type JobsViewPhase = "loading" | "first-time" | "idle" | "searching" | "results" | "scoring";

const FREE_MATCH_LOST_NOTICE =
  "Your free match is no longer available. Review the cost before scoring.";

const tabId = (tab: TabId) => `jobs-tab-${tab}`;
const panelId = (tab: TabId) => `jobs-tabpanel-${tab}`;

function TabPanel({ tab, current, children }: { tab: TabId; current: TabId; children: React.ReactNode }) {
  if (tab !== current) return null;
  return (
    <Box role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)} sx={{ pt: 3 }}>
      {children}
    </Box>
  );
}

const hasFilters = (filters: JobSearchFilters) => Object.keys(filters).length > 0;
const jobsLabel = (count: number) => `${count} ${count === 1 ? "job" : "jobs"}`;

/**
 * Keeps only registered sources in stored filters: a last or saved search can
 * name a provider removed since (400 UNKNOWN_SOURCE on every run). Drops
 * `sources` when none remain. Unchanged while the providers are unknown.
 */
function sanitizeFilters(
  filters: JobSearchFilters | null | undefined,
  providers: readonly string[] | undefined
): JobSearchFilters {
  const { sources, ...rest } = filters ?? {};
  if (!sources || !providers) return filters ?? {};
  const registered = sources.filter((source) => providers.includes(source));
  return registered.length > 0 ? { ...rest, sources: registered } : rest;
}

/**
 * Jobs For You dashboard view.
 *
 * First visit: `FirstTimeCTA` previews the profile-built searches; one click
 * searches and, when the free match is available, scores the first page for
 * free (`expectFree`, so it can never turn into a charge). Returning users get
 * their last search restored and run once. Results support filters, sort,
 * paging, refresh, billed scoring with an estimate, hide with undo, save, and
 * saved searches.
 */
export default function JobsForYouView() {
  const { status, error: statusError, refresh: refreshStatus } = useSearchStatus();
  const queryBuilder = useQueryBuilder(status?.lastSearch?.queries);
  const [request, setRequest] = useState<DashboardSearchRequest | null>(null);
  const [filters, setFilters] = useState<JobSearchFilters>({});
  const [sort, setSort] = useState<JobSort>("relevance");
  const search = useJobSearch(request);
  const freeMatch = useJobMatching();
  const savedJobs = useSavedJobs();
  const savedSearches = useSavedSearches();
  const visit = useJobVisitState();
  const { showSnackbar } = useSnackbar();
  const { mutate: mutateCache } = useSWRConfig();

  const [tab, setTab] = useState<TabId>("results");
  const [ctaDismissed, setCtaDismissed] = useState(false);
  const [buildFailed, setBuildFailed] = useState(false);
  const [flowRunning, setFlowRunning] = useState(false);
  const [notice, setNotice] = useState<{ severity: AlertColor; message: string } | null>(null);
  const [scoreDialog, setScoreDialog] = useState<{ refs: JobRef[]; notice?: string } | null>(null);
  const [undoJob, setUndoJob] = useState<JobListing | null>(null);
  const initializedRef = useRef(false);
  const buildRequestedRef = useRef(false);

  const isFirstTime = Boolean(
    status && !status.hasPreviousSearch && !status.freeMatchUsed && !request && !ctaDismissed
  );

  // Returning user: restore the last search once and run it.
  useEffect(() => {
    if (!status || initializedRef.current) return;
    initializedRef.current = true;
    const last = status.lastSearch;
    const queries = normalizeQueries(last?.queries ?? []);
    if (!last || queries.length === 0) return;
    const lastFilters = sanitizeFilters(last.filters, status.providers);
    setFilters(lastFilters);
    setRequest({ queries, filters: lastFilters, sort: "relevance", page: 1, limit: JOBS_PAGE_SIZE });
  }, [status]);

  const { build } = queryBuilder;
  const buildPreview = useCallback(() => {
    setBuildFailed(false);
    build().catch(() => setBuildFailed(true));
  }, [build]);

  // First visit: build the query preview once (free).
  useEffect(() => {
    if (!isFirstTime || buildRequestedRef.current) return;
    buildRequestedRef.current = true;
    buildPreview();
  }, [isFirstTime, buildPreview]);

  const startSearch = useCallback((next: DashboardSearchRequest) => {
    setRequest(next);
    setTab("results");
  }, []);

  /** One click: search, show results, then score them with the free match. */
  const runFirstTimeFlow = async () => {
    if (!status) return;
    setNotice(null);
    setFlowRunning(true);
    try {
      const built = queryBuilder.built ?? (await queryBuilder.build());
      const queries = normalizeQueries(built.queries);
      if (queries.length === 0) {
        setCtaDismissed(true);
        return;
      }
      queryBuilder.setQueries(queries);
      setFilters({});
      setSort("relevance");
      const firstRequest: DashboardSearchRequest = {
        queries,
        filters: {},
        sort: "relevance",
        page: 1,
        limit: JOBS_PAGE_SIZE,
      };
      const result = await searchJobs(firstRequest);
      // Prime the cache so showing the results does not search a second time.
      await mutateCache(jobSearchKey(firstRequest), result, { revalidate: false });
      startSearch(firstRequest);

      if (status.freeMatchAvailable && result.jobs.length > 0) {
        const refs = result.jobs.slice(0, status.freeMatchJobLimit).map(toJobRef);
        try {
          const response = await freeMatch.match(refs, { expectFree: true });
          await mutateCache(
            jobSearchKey(firstRequest),
            (current?: JobSearchResponse) =>
              current ? mergeMatchesInto(current, response.matches) : current,
            { revalidate: false }
          );
          if (response.matches.length > 0) {
            setNotice({
              severity: "success",
              message: `Your free match scored ${jobsLabel(response.matches.length)}.${
                response.skipped.length > 0
                  ? ` ${response.skipped.length} could not be analyzed.`
                  : ""
              }`,
            });
          } else {
            // Nothing scored. Not `charge.free`: no posting could be fetched
            // and the free match was not used. `charge.free`: postings failed
            // analysis and the claim may be used (the status refresh tells).
            const analysisFailed = response.skipped.some(
              (item) => item.reason === "EXTRACTION_FAILED"
            );
            setNotice({
              severity: "warning",
              message: `${
                analysisFailed
                  ? "We could not analyze these postings."
                  : "None of these jobs could be scored right now."
              }${response.charge.free ? "" : " Your free match is still available."}`,
            });
          }
        } catch (err) {
          if (getJobsErrorCode(err) === "FREE_MATCH_UNAVAILABLE") {
            // Never charge silently: the status refresh below picks up the
            // used/ineligible state and the dialog asks before any paid match.
            setScoreDialog({ refs: result.jobs.map(toJobRef), notice: FREE_MATCH_LOST_NOTICE });
          } else {
            setNotice({
              severity: "error",
              message: `We found jobs but could not score them. ${getJobsErrorMessage(err)}`,
            });
          }
        }
      }
      void refreshStatus();
    } catch (err) {
      setNotice({
        severity: "error",
        message: getJobsErrorMessage(err, "Could not search for jobs. Please try again."),
      });
    } finally {
      setFlowRunning(false);
    }
  };

  const editSearchesFromCta = () => {
    if (queryBuilder.built) queryBuilder.setQueries(queryBuilder.built.queries);
    setCtaDismissed(true);
  };

  const buildIntoEditor = async () => {
    try {
      const built = await queryBuilder.build();
      queryBuilder.setQueries(built.queries);
    } catch (err) {
      showSnackbar(getJobsErrorMessage(err, "Could not build searches from your profile."), "error");
    }
  };

  const runEditedSearch = () => {
    if (queryBuilder.queries.length === 0) return;
    setNotice(null);
    startSearch({
      queries: queryBuilder.queries,
      filters,
      sort,
      page: 1,
      limit: JOBS_PAGE_SIZE,
    });
  };

  const handleFilterChange = (next: JobSearchFilters) => {
    setFilters(next);
    setRequest((current) => (current ? { ...current, filters: next, page: 1 } : current));
  };

  const handleSortChange = (next: JobSort) => {
    setSort(next);
    setRequest((current) => (current ? { ...current, sort: next, page: 1 } : current));
  };

  const handlePageChange = (page: number) => {
    setRequest((current) => (current ? { ...current, page } : current));
  };

  const handleRefresh = () => {
    search.refresh().catch((err: unknown) =>
      showSnackbar(getJobsErrorMessage(err, "Could not refresh the results."), "error")
    );
  };

  const handleScored = async (response: MatchResponse) => {
    await search.mergeMatches(response.matches);
    void refreshStatus();
  };

  const { hideJob, undoHide } = search;
  const handleHide = useCallback(
    (job: JobListing) => {
      setUndoJob(job);
      hideJob(job).catch((err: unknown) => {
        setUndoJob(null);
        showSnackbar(getJobsErrorMessage(err, "Could not hide the job."), "error");
      });
    },
    [hideJob, showSnackbar]
  );

  const handleUndoHide = () => {
    const job = undoJob;
    setUndoJob(null);
    if (!job) return;
    undoHide(job).catch((err: unknown) =>
      showSnackbar(getJobsErrorMessage(err, "Could not restore the job."), "error")
    );
  };

  const { markSeen } = visit;
  const openJob = useCallback(
    (job: JobListing) => {
      markSeen(job);
      // Provider URLs are untrusted: only http(s) links are opened.
      if (isHttpUrl(job.url)) window.open(job.url, "_blank", "noopener,noreferrer");
    },
    [markSeen]
  );

  const loadSavedSearch = (saved: SavedJobSearch) => {
    const queries = normalizeQueries(saved.queries);
    if (queries.length === 0) return;
    const savedFilters = sanitizeFilters(saved.filters, status?.providers);
    queryBuilder.setQueries(queries);
    setFilters(savedFilters);
    setCtaDismissed(true);
    setNotice(null);
    startSearch({ queries, filters: savedFilters, sort, page: 1, limit: JOBS_PAGE_SIZE });
  };

  const saveCurrentSearch = async (name: string) => {
    await savedSearches.save({
      name,
      queries: request?.queries ?? queryBuilder.queries,
      filters,
    });
    showSnackbar("Search saved", "success");
  };

  const deleteSavedSearch = (saved: SavedJobSearch) => {
    savedSearches
      .remove(saved.id)
      .catch((err: unknown) =>
        showSnackbar(getJobsErrorMessage(err, "Could not delete the saved search."), "error")
      );
  };

  const { toggleSave, isSaved } = savedJobs;
  const renderActions = useCallback(
    (job: JobListing, withHide: boolean) => (
      <JobCardActions
        job={job}
        isSaved={isSaved(job)}
        onToggleSave={toggleSave}
        onHide={withHide ? handleHide : undefined}
      />
    ),
    [isSaved, toggleSave, handleHide]
  );

  const pageJobs = search.jobs;
  const unscoredJobs = useMemo(
    () => pageJobs.filter((job) => !search.matches[jobKey(job)]),
    [pageJobs, search.matches]
  );

  const openScoreDialog = () => {
    const targets = unscoredJobs.length > 0 ? unscoredJobs : pageJobs;
    setScoreDialog({ refs: targets.map(toJobRef) });
  };

  let phase: JobsViewPhase;
  if (!status) phase = "loading";
  else if (isFirstTime) phase = "first-time";
  else if (freeMatch.matching) phase = "scoring";
  else if (search.isLoading) phase = "searching";
  else if (search.data) phase = "results";
  else phase = "idle";

  const data = search.data;
  const providers = status?.providers ?? [];
  // A refresh replaces the current page: changing page, sort or filters meanwhile is blocked.
  const refreshing = search.isRefreshing;

  const renderResults = () => {
    if (!request) {
      return (
        <EmptyState
          icon={<TravelExploreIcon />}
          title="Start a search"
          message="Add searches above, or let us build them from your profile."
          action={{ label: "Build from my profile", onClick: () => void buildIntoEditor() }}
        />
      );
    }
    // The hook has no data while the current request failed: no stale cards,
    // so Score, Hide and paging are unavailable until the retry succeeds.
    if (search.error) {
      // A source filter naming a removed provider fails every retry: clear instead.
      const unknownSource = getJobsErrorCode(search.error) === "UNKNOWN_SOURCE";
      return (
        <Alert
          severity="error"
          action={
            unknownSource ? (
              <Button color="inherit" size="small" onClick={() => handleFilterChange({})}>
                Clear filters
              </Button>
            ) : (
              <Button color="inherit" size="small" onClick={() => void search.retry()}>
                Try again
              </Button>
            )
          }
        >
          {unknownSource
            ? "A job source in your filters is no longer available. Clear filters to search again."
            : getJobsErrorMessage(search.error, "Could not load jobs. Please try again.")}
        </Alert>
      );
    }
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {data?.degraded && <Alert severity="warning">{getDegradedMessage(data.failures)}</Alert>}
        <ActionBar
          total={phase === "searching" ? null : (data?.total ?? null)}
          sort={sort}
          onSortChange={handleSortChange}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          disabled={phase === "searching" || refreshing}
          scoreAction={
            <ScoreMatchesButton
              unscoredCount={unscoredJobs.length}
              pageCount={pageJobs.length}
              onClick={openScoreDialog}
              busy={phase === "scoring"}
              disabled={phase === "searching"}
            />
          }
          savedSearchesAction={
            <SavedSearchesMenu
              savedSearches={savedSearches.savedSearches}
              canSave={request.queries.length > 0}
              defaultName={request.queries[0] ?? ""}
              onSave={saveCurrentSearch}
              onLoad={loadSavedSearch}
              onManage={() => setTab("saved-searches")}
            />
          }
        />
        {phase === "scoring" && (
          <Box>
            <LinearProgress aria-label="Scoring matches" />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Scoring your matches for free. Cards update when it is done.
            </Typography>
          </Box>
        )}
        {phase !== "searching" && data && data.jobs.length === 0 ? (
          <EmptyState
            icon={<SearchOffIcon />}
            title="No jobs found"
            message={
              hasFilters(request.filters ?? {})
                ? "Try removing some filters."
                : "Try different or broader searches."
            }
            action={
              hasFilters(request.filters ?? {})
                ? { label: "Clear filters", onClick: () => handleFilterChange({}) }
                : undefined
            }
          />
        ) : (
          <JobCardGrid loading={phase === "searching"} aria-label="Search results">
            {pageJobs.map((job) => (
              <JobCard
                key={jobKey(job)}
                job={job}
                match={search.matches[jobKey(job)] ?? null}
                seen={visit.isSeen(job)}
                isNew={visit.isNew(job)}
                onClick={openJob}
                actions={renderActions(job, true)}
              />
            ))}
          </JobCardGrid>
        )}
        {data && phase !== "searching" && (
          <Pagination
            page={request.page ?? 1}
            limit={request.limit ?? JOBS_PAGE_SIZE}
            total={data.total}
            onPageChange={handlePageChange}
            disabled={refreshing}
          />
        )}
      </Box>
    );
  };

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
          value={tab}
          onChange={(_event, next: TabId) => setTab(next)}
          variant="scrollable"
          allowScrollButtonsMobile
          aria-label="Jobs For You sections"
          sx={{ borderBottom: 1, borderColor: "divider" }}
        >
          <Tab value="results" label="Search Results" id={tabId("results")} aria-controls={panelId("results")} />
          <Tab
            value="saved-jobs"
            label={`Saved Jobs (${savedJobs.savedJobs.length})`}
            id={tabId("saved-jobs")}
            aria-controls={panelId("saved-jobs")}
          />
          <Tab
            value="saved-searches"
            label={`Saved Searches (${savedSearches.savedSearches.length})`}
            id={tabId("saved-searches")}
            aria-controls={panelId("saved-searches")}
          />
        </Tabs>

        <TabPanel tab="results" current={tab}>
          {notice && (
            <Alert severity={notice.severity} onClose={() => setNotice(null)} sx={{ mb: 2 }}>
              {notice.message}
            </Alert>
          )}
          {phase === "loading" &&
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
          {phase === "first-time" && status && (
            <FirstTimeCTA
              status={status}
              built={queryBuilder.built}
              building={queryBuilder.building}
              buildFailed={buildFailed}
              onRetryBuild={buildPreview}
              onStart={() => void runFirstTimeFlow()}
              running={flowRunning}
              onEditSearches={editSearchesFromCta}
            />
          )}
          {phase !== "loading" && phase !== "first-time" && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <QueryEditor
                queries={queryBuilder.queries}
                onAdd={queryBuilder.addQuery}
                onRemove={queryBuilder.removeQuery}
                onSuggest={queryBuilder.suggestMore}
                suggesting={queryBuilder.suggesting}
                aiQueries={queryBuilder.built?.aiQueries}
                onSearch={runEditedSearch}
                searchLabel={request ? "Update search" : "Search"}
                disabled={phase === "scoring"}
              />
              <FilterChips
                value={filters}
                onFilterChange={handleFilterChange}
                sources={providers}
                showMatchTier
                disabled={phase === "searching" || phase === "scoring" || refreshing}
              />
              {renderResults()}
            </Box>
          )}
        </TabPanel>

        <TabPanel tab="saved-jobs" current={tab}>
          <SavedJobsTab
            savedJobs={savedJobs.savedJobs}
            isLoading={savedJobs.isLoading}
            error={savedJobs.error}
            renderActions={(job) => renderActions(job, false)}
            onOpenJob={openJob}
            isSeen={visit.isSeen}
          />
        </TabPanel>

        <TabPanel tab="saved-searches" current={tab}>
          <SavedSearchesTab
            savedSearches={savedSearches.savedSearches}
            isLoading={savedSearches.isLoading}
            error={savedSearches.error}
            onLoad={loadSavedSearch}
            onDelete={deleteSavedSearch}
          />
        </TabPanel>
      </Box>

      {scoreDialog && (
        <ScoreMatchesDialog
          open
          refs={scoreDialog.refs}
          notice={scoreDialog.notice}
          onClose={() => setScoreDialog(null)}
          onScored={handleScored}
        />
      )}

      <Snackbar
        open={Boolean(undoJob)}
        autoHideDuration={6000}
        onClose={(_event, reason) => {
          if (reason !== "clickaway") setUndoJob(null);
        }}
        message={undoJob ? `Hidden "${undoJob.title}"` : ""}
        action={
          <Button color="secondary" size="small" onClick={handleUndoHide}>
            Undo
          </Button>
        }
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: `${bottomNavHeight + 16}px`, md: 24 } }}
      />
    </Box>
  );
}
