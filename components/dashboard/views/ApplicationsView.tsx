"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Skeleton, Typography } from "@mui/material";
import { Add as AddIcon, SendOutlined as SendIcon } from "@mui/icons-material";
import JobsDialog from "@/components/jobs/JobsDialog";
import type { Application, BulkApplicationsRequest, SavedJob } from "@/lib/api/applications";
import { useApplications } from "@/hooks/useApplications";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import { CV_LIST_LIMIT, useCvList } from "@/hooks/useCvList";
import { isEditableTarget, useSelection } from "@/hooks/useSelection";
import { useSnackbar } from "@/hooks/useSnackbar";
import { NO_CV_FILTER } from "../cv-management/cvRoutes";
import { SELECTION_BAR_CLEARANCE } from "../cv-gallery/CVBulkActionBar";
import ApplicationsBoard from "../applications/board/ApplicationsBoard";
import { BOARD_COLUMN_MIN_WIDTH } from "../applications/board/ColumnShell";
import { savedJobPath } from "../applications/board/SavedColumn";
import { CARD_ATTR, CARD_TITLE_ATTR } from "../applications/board/ApplicationBoardCard";
import ApplicationsList from "../applications/list/ApplicationsList";
import ApplicationsBulkBar from "../applications/list/ApplicationsBulkBar";
import { bulkFailedMessage, bulkResultMessage } from "../applications/list/bulkMessages";
import { DEFAULT_LIST_SORT, sortApplications } from "../applications/list/listSort";
import NeedsAttentionCard from "../applications/attention/NeedsAttentionCard";
import ApplicationsToolbar, { cvFilterLabel } from "../applications/ApplicationsToolbar";
import ApplicationDrawer from "../applications/ApplicationDrawer";
import AddApplicationDialog from "../applications/AddApplicationDialog";
import CVHeaderCard, { useCvMetadata } from "../applications/CVHeaderCard";
import JobSearchSummary from "../applications/summary/JobSearchSummary";
import { matchesFlowNode, type FlowNodeId } from "../applications/summary/jobSearchFlow";
import { useApplicationsUrlState, type ApplicationsViewMode } from "../applications/useApplicationsUrlState";

/** A box with a dashed border around an empty state. */
const emptyStateSx = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  py: 8,
  px: 3,
  border: "1px dashed",
  borderColor: "divider",
  borderRadius: 1,
} as const;

const NO_ROWS: Application[] = [];
const NO_IDS: ReadonlySet<string> = new Set();

/** Sent with the filtered CV, or without one (`NO_CV_FILTER`); every application without a filter. */
const matchesCvFilter = (application: Application, cvFilter: string | null) =>
  cvFilter === null ||
  (cvFilter === NO_CV_FILTER ? application.cv_metadata_id === null : application.cv_metadata_id === cvFilter);

/** The search over company, job title and the CV's name (lower case). */
const matchesSearch = (application: Pick<Application, "company_name" | "job_title" | "cv">, query: string) =>
  !query ||
  [application.company_name, application.job_title, application.cv?.cv_name].some((text) =>
    text?.toLowerCase().includes(query)
  );

/** The search over a saved job's company and job title (lower case). */
const matchesSavedSearch = (job: SavedJob, query: string) =>
  !query || [job.company, job.title].some((text) => text?.toLowerCase().includes(query));

/** The page while the applications load: the summary, then the four columns or the list's rows. */
function LoadingContent({ view }: { view: ApplicationsViewMode }) {
  return (
    <Box aria-busy sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Skeleton variant="rounded" height={180} />
      {view === "list" ? (
        <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1, px: 2, py: 1 }}>
          {[0, 1, 2, 3, 4].map((row) => (
            <Skeleton key={row} variant="text" height={40} />
          ))}
        </Box>
      ) : (
        <Box sx={{ display: "flex", gap: 1.5, overflow: "hidden" }}>
          {[0, 1, 2, 3].map((column) => (
            <Box
              key={column}
              sx={{ flex: "1 1 0", minWidth: BOARD_COLUMN_MIN_WIDTH, p: 1, borderRadius: 1, bgcolor: "action.hover" }}
            >
              <Skeleton variant="text" width="50%" sx={{ mb: 1 }} />
              {[0, 1].map((card) => (
                <Skeleton key={card} variant="rounded" height={88} sx={{ mb: 1 }} />
              ))}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

/**
 * ApplicationsView Component
 *
 * The Applications page (/dashboard/applications, desktop): every
 * application of the user as a board or a list. From the top: the title
 * with "Add application"; the toolbar (search, the CV filter, the chart's
 * filter pill, Board or List); the CV's card when the page is filtered to
 * one CV; what needs attention among the applications in scope (when
 * anything does); the job search summary of them; the board or
 * the list, which the chart's selected node filters further. A card or a
 * row opens the application in a drawer.
 *
 * The list's rows can be selected (a checkbox, Shift for a range, the
 * header's for every row shown; Escape clears them).
 *
 * The board starts with the jobs saved in Jobs For You (not while the CV
 * filter or the chart's node is set: a saved job has neither); a saved job
 * dropped on a column becomes an application there. With no application
 * yet, saved jobs still show the board.
 *
 * The CV filter lives in the URL (`?cv=<id>`, `?cv=none`): the My CVs
 * gallery's "Applications" action and the CV List panel set it. The view
 * (`?view=list`) and the open application (`?application=<id>`) are in the
 * URL too, and when the drawer closes focus goes back to its card or row.
 */
const ApplicationsView: React.FC = () => {
  const {
    applications,
    error,
    isLoading,
    moveApplication,
    create,
    update,
    remove,
    bulk,
    applyFromSaved,
    pending,
    refresh,
  } = useApplications();
  const {
    savedJobs,
    error: savedError,
    isLoading: savedLoading,
    unsave,
    refresh: refreshSaved,
  } = useSavedJobs();
  const router = useRouter();
  const { data: cvs } = useCvList();
  const { cvFilter, applicationId, view, setCvFilter, setView, openApplication, closeApplication } =
    useApplicationsUrlState();
  const { showSnackbar } = useSnackbar();
  const [search, setSearch] = useState("");
  const [chartFilter, setChartFilter] = useState<FlowNodeId | null>(null);
  const [listSort, setListSort] = useState(DEFAULT_LIST_SORT);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Application | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [bulkRunning, setBulkRunning] = useState(false);
  /** The rows a bulk move on its way includes. */
  const [bulkMoveIds, setBulkMoveIds] = useState<ReadonlySet<string>>(NO_IDS);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  /** The rows the delete confirmation names (kept while it closes). */
  const [bulkDeleteIds, setBulkDeleteIds] = useState<string[]>([]);
  /**
   * What just took the focused control away with it, so focus can be put back once it settles:
   * a bulk action (the bar once nothing is selected, Move to while it runs, the dialog), or
   * clearing the selection (the bar).
   */
  const [refocus, setRefocus] = useState<"bulk" | "clear" | null>(null);
  /** The bar's "Move to" button. */
  const moveButtonRef = useRef<HTMLButtonElement>(null);
  /** The row whose checkbox was toggled last, until every row is chosen or none is. */
  const lastToggledRef = useRef<string | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const filteredCvId = cvFilter && cvFilter !== NO_CV_FILTER ? cvFilter : null;
  const filteredCvInList = Boolean(filteredCvId && cvs?.some((cv) => cv.id === filteredCvId));
  const { cv: filteredCv, error: filteredCvError, notFound: filteredCvNotFound } = useCvMetadata(filteredCvId);
  // Deleted: the server says so; until it answers, when the whole CV list (shorter than a page) does not have it.
  const filteredCvDeleted =
    filteredCvNotFound ||
    Boolean(
      filteredCvId &&
        !filteredCv &&
        !filteredCvError &&
        cvs &&
        cvs.length < CV_LIST_LIMIT &&
        !filteredCvInList
    );
  // The CV's name when the CV list does not have it (yet): from the CV itself, else from its applications.
  const cvFilterName = filteredCvDeleted
    ? "Deleted CV"
    : (filteredCv?.cv_name ??
      applications.find((application) => application.cv && application.cv.id === filteredCvId)?.cv?.cv_name ??
      undefined);
  const query = search.trim().toLowerCase();

  // The toolbar's filters scope the chart and the applications shown; the chart's node, the applications only.
  const inScope = useMemo(
    () =>
      applications.filter(
        (application) => matchesCvFilter(application, cvFilter) && matchesSearch(application, query)
      ),
    [applications, cvFilter, query]
  );
  // A new scope (CV filter or search) where the chart's node is empty drops it: the board or
  // the list never shows nothing only because of it.
  const scopeKey = `${cvFilter ?? ""}\n${query}`;
  const [chartScopeKey, setChartScopeKey] = useState(scopeKey);
  if (scopeKey !== chartScopeKey) {
    setChartScopeKey(scopeKey);
    if (chartFilter && !inScope.some((application) => matchesFlowNode(chartFilter, application))) setChartFilter(null);
  }
  const shown = useMemo(
    () => (chartFilter ? inScope.filter((application) => matchesFlowNode(chartFilter, application)) : inScope),
    [inScope, chartFilter]
  );
  const listRows = useMemo(
    () => (view === "list" ? sortApplications(shown, listSort) : NO_ROWS),
    [view, shown, listSort]
  );

  // The Saved column: the saved jobs the list on screen has no application of yet (the server's
  // saved jobs may not know of one just made), and none on its way to being one.
  const showSaved = view === "board" && cvFilter === null && chartFilter === null;
  const savedLeft = useMemo(() => {
    const made = new Set(applications.map((application) => application.posting_id));
    for (const card of pending) made.add(card.posting_id);
    return savedJobs.filter((job) => !made.has(job.posting_id));
  }, [applications, pending, savedJobs]);
  const savedShown = useMemo(() => savedLeft.filter((job) => matchesSavedSearch(job, query)), [savedLeft, query]);
  const pendingShown = useMemo(() => pending.filter((card) => matchesSearch(card, query)), [pending, query]);
  /** The CV tailored for a saved job, named as the CV list has it (its card shows it while it is made). */
  const tailoredCvOf = (job: SavedJob) => {
    const cv = job.tailored_cv_id ? cvs?.find((item) => item.id === job.tailored_cv_id) : undefined;
    return cv ? { id: cv.id, cv_name: cv.cv_name ?? null } : null;
  };

  // The list's rows in order: what the selection, its ranges and select-all work on (none on the
  // board; nothing is dropped while the applications load).
  const rowIds = useMemo(
    () => (isLoading && applications.length === 0 ? undefined : listRows.map((application) => application.id)),
    [isLoading, applications.length, listRows]
  );
  const selection = useSelection(rowIds);
  const { selectedIds, setMany } = selection;
  const selecting = selectedIds.size > 0;
  const selectedRowIds = listRows.filter((application) => selectedIds.has(application.id)).map(({ id }) => id);

  const scope =
    cvFilter === null
      ? "All your applications"
      : cvFilter === NO_CV_FILTER
        ? "Applications sent without a CV"
        : filteredCvDeleted
          ? "Applications sent with a deleted CV"
          : `Applications sent with ${cvFilterLabel(cvFilter, cvs, cvFilterName)}`;
  const caption = query ? `${scope}, matching "${search.trim()}"` : scope;

  /** The control that opened the drawer when it is not the application's card or row (the needs attention card's Open). */
  const openerRef = useRef<HTMLElement | null>(null);
  const openFrom = (id: string, opener: HTMLElement | null = null) => {
    openerRef.current = opener;
    openApplication(id);
  };

  // Focus goes back to what opened the drawer, without scrolling, while it is there; else to the
  // card of the application the drawer showed (it may be in another column now).
  const shownIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (applicationId) {
      shownIdRef.current = applicationId;
      return;
    }
    const id = shownIdRef.current;
    const opener = openerRef.current;
    shownIdRef.current = null;
    openerRef.current = null;
    if (!id) return;
    if (opener?.isConnected) {
      opener.focus({ preventScroll: true });
      return;
    }
    // Compared, not put in a selector: the id comes from the URL.
    const card = Array.from(document.querySelectorAll<HTMLElement>(`[${CARD_ATTR}]`)).find(
      (element) => element.getAttribute(CARD_ATTR) === id
    );
    (card?.querySelector<HTMLElement>(`[${CARD_TITLE_ATTR}]`) ?? headingRef.current)?.focus();
  }, [applicationId]);

  const askToDelete = (application: Application) => {
    setDeleteTarget(application);
    setDeleteOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await remove(deleteTarget.id);
      setDeleteOpen(false);
      showSnackbar(`Deleted the application to ${deleteTarget.company_name}`, "success");
      if (applicationId === deleteTarget.id) closeApplication();
      else headingRef.current?.focus();
    } catch {
      showSnackbar("Could not delete the application. Please try again.", "error");
    } finally {
      setDeleting(false);
    }
  };

  /** One bulk action on the selected rows: the ones it was done to leave the selection, the failed ones stay for a retry. */
  const runBulk = async (request: BulkApplicationsRequest) => {
    setBulkRunning(true);
    if (request.action === "move") setBulkMoveIds(new Set(request.ids));
    try {
      const result = await bulk(request);
      setMany(result.succeeded, false);
      const { message, severity } = bulkResultMessage(request, result);
      showSnackbar(message, severity);
    } catch {
      showSnackbar(bulkFailedMessage(request.action, request.ids.length), "error");
    } finally {
      setBulkRunning(false);
      setBulkMoveIds(NO_IDS);
      setRefocus("bulk");
    }
  };

  const confirmBulkDelete = async () => {
    await runBulk({ action: "delete", ids: bulkDeleteIds });
    setBulkDeleteOpen(false);
  };

  // When that left focus nowhere on the page, it goes, without scrolling the list away: to the
  // bar's Move to while rows are still selected (a move that failed for some); after a clear, to
  // the checkbox of the row toggled last; else to the page's title.
  useEffect(() => {
    if (!refocus || bulkDeleteOpen) return;
    setRefocus(null);
    const toggled = lastToggledRef.current;
    if (refocus === "clear") lastToggledRef.current = null;
    if (pageRef.current?.contains(document.activeElement)) return;
    // The row's checkbox, by the row's id (compared, not put in a selector).
    const toggledCheckbox =
      refocus === "clear" && toggled !== null
        ? Array.from(pageRef.current?.querySelectorAll<HTMLElement>(`[${CARD_ATTR}]`) ?? [])
            .find((row) => row.getAttribute(CARD_ATTR) === toggled)
            ?.querySelector<HTMLElement>('input[type="checkbox"]')
        : null;
    const target = (selecting ? moveButtonRef.current : null) ?? toggledCheckbox ?? headingRef.current;
    target?.focus({ preventScroll: true });
  }, [refocus, bulkDeleteOpen, selecting]);

  const clearSelection = () => {
    selection.clear();
    setRefocus("clear");
  };

  const renderContent = () => {
    if (isLoading && applications.length === 0) return <LoadingContent view={view} />;
    if (error && applications.length === 0) {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void refresh()} sx={{ fontWeight: 600 }}>
              Retry
            </Button>
          }
        >
          Could not load your applications. Please try again.
        </Alert>
      );
    }
    const hasApplications = applications.length > 0;
    const savedFailed = Boolean(savedError) && savedJobs.length === 0;
    // No application yet: saved jobs to start from (or their loading, or its failure, with a retry)
    // still show the board, with nothing to sum up.
    const boardForSaved = showSaved && (savedLeft.length > 0 || pending.length > 0 || savedLoading || savedFailed);
    if (!hasApplications && !boardForSaved) {
      return (
        <Box sx={emptyStateSx}>
          <SendIcon sx={{ fontSize: 48, color: "text.disabled", mb: 1.5 }} />
          <Typography variant="h6" component="h2" color="text.secondary">
            No applications yet
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2, maxWidth: 480 }}>
            Add the jobs you apply to, then move each one along as you hear back.
          </Typography>
          <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setAddOpen(true)}>
            Add application
          </Button>
        </Box>
      );
    }
    // The board or the list keeps its place whether or not the cards above it show, so the
    // first application (or the last one going) never remounts it mid-drag.
    return (
      <>
        {hasApplications && (
          <NeedsAttentionCard
            applications={inScope}
            onUpdate={update}
            onMove={(id, status) => void moveApplication(id, status)}
            onOpen={openFrom}
            onFocusLeave={() => headingRef.current?.focus({ preventScroll: true })}
          />
        )}
        {hasApplications && (
          <JobSearchSummary
            applications={inScope}
            selectedNodeId={chartFilter}
            onSelectNode={setChartFilter}
            caption={caption}
            emptyMessage="No applications match these filters."
          />
        )}
        {view === "list" ? (
          <ApplicationsList
            applications={listRows}
            sort={listSort}
            onSortChange={setListSort}
            selectedIds={selectedIds}
            onSelect={(id, position, range) => {
              lastToggledRef.current = id;
              if (range) selection.selectRange(id, position);
              else selection.toggle(id, position);
            }}
            onSelectAll={(selected) => {
              lastToggledRef.current = null;
              if (selected) selection.selectAll();
              else selection.clear();
            }}
            onMove={(id, status) => void moveApplication(id, status)}
            onOpen={(id) => openFrom(id)}
            busyIds={bulkMoveIds}
          />
        ) : (
          <ApplicationsBoard
            applications={shown}
            onMove={(id, status) => void moveApplication(id, status)}
            onOpen={(id) => openFrom(id)}
            onDelete={askToDelete}
            saved={
              showSaved
                ? {
                    jobs: savedShown,
                    total: savedLeft.length,
                    loading: savedLoading,
                    failed: savedFailed,
                    onRetry: () => void refreshSaved(),
                    onOpen: (job) => router.push(savedJobPath(job.posting_id)),
                    onUnsave: (job) => void unsave(job),
                    pending: pendingShown,
                    onApply: (job, status) => void applyFromSaved(job, status, tailoredCvOf(job)),
                  }
                : undefined
            }
          />
        )}
      </>
    );
  };

  // Escape clears the selection, for keys pressed on the page itself: not in a field, and not in
  // a dialog or menu (those render outside this box).
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (event.key !== "Escape" || !selecting || bulkRunning || bulkDeleteOpen) return;
    if (!event.currentTarget.contains(target) || isEditableTarget(target)) return;
    event.preventDefault();
    clearSelection();
  };

  return (
    <Box
      ref={pageRef}
      onKeyDown={handleKeyDown}
      sx={{
        position: "relative",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        bgcolor: "background.default",
      }}
    >
      <Box sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        <Box
          sx={{
            px: { xs: 2, sm: 3 },
            pt: { xs: 2, sm: 3 },
            // While rows are selected the selection bar floats over the bottom: the last row stays clear of it.
            pb: selecting ? `${24 + SELECTION_BAR_CLEARANCE}px` : 3,
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                ref={headingRef}
                tabIndex={-1}
                variant="h4"
                component="h1"
                fontWeight={600}
                gutterBottom
                sx={{ outline: "none" }}
              >
                Applications
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Where you applied and how each application is going.
              </Typography>
            </Box>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddOpen(true)} sx={{ flexShrink: 0 }}>
              Add application
            </Button>
          </Box>

          <ApplicationsToolbar
            search={search}
            onSearchChange={setSearch}
            cvFilter={cvFilter}
            onCvFilterChange={setCvFilter}
            cvs={cvs}
            cvFilterName={cvFilterName}
            chartFilter={chartFilter}
            onClearChartFilter={() => setChartFilter(null)}
            view={view}
            onViewChange={setView}
          />

          {filteredCvId &&
            (filteredCvDeleted ? (
              <Alert
                severity="info"
                action={
                  <Button color="inherit" size="small" onClick={() => setCvFilter(null)} sx={{ fontWeight: 600 }}>
                    Show all applications
                  </Button>
                }
              >
                This CV was deleted. Its applications are now under No CV.
              </Alert>
            ) : (
              <CVHeaderCard key={filteredCvId} cvId={filteredCvId} />
            ))}

          {renderContent()}
        </Box>
      </Box>

      {selecting && (
        <ApplicationsBulkBar
          count={selectedRowIds.length}
          running={bulkRunning}
          onMove={(status) => void runBulk({ action: "move", ids: selectedRowIds, status })}
          onDelete={() => {
            setBulkDeleteIds(selectedRowIds);
            setBulkDeleteOpen(true);
          }}
          onClear={clearSelection}
          moveButtonRef={moveButtonRef}
        />
      )}

      <ApplicationDrawer
        applicationId={applicationId}
        application={applications.find((application) => application.id === applicationId)}
        cvs={cvs}
        onClose={closeApplication}
        onMove={(id, status) => void moveApplication(id, status)}
        onUpdate={update}
        onDelete={askToDelete}
      />

      <AddApplicationDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        cvs={cvs}
        // Only a CV that is there: a deleted one would make the save fail.
        defaultCvId={filteredCvInList ? filteredCvId : null}
        onCreate={create}
      />

      <JobsDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        busy={deleting}
        maxWidth="xs"
        title={`Delete the application to ${deleteTarget?.company_name ?? ""}?`}
        subtitle="Its history goes with it. You can't undo this."
        actions={
          <>
            <Button onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button color="error" variant="contained" onClick={() => void confirmDelete()} disabled={deleting}>
              Delete
            </Button>
          </>
        }
      />

      <JobsDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        busy={bulkRunning}
        maxWidth="xs"
        title={
          bulkDeleteIds.length === 1 ? "Delete 1 application?" : `Delete ${bulkDeleteIds.length} applications?`
        }
        subtitle={
          bulkDeleteIds.length === 1
            ? "Its history goes with it. You can't undo this."
            : "Their history goes with them. You can't undo this."
        }
        actions={
          <>
            <Button onClick={() => setBulkDeleteOpen(false)} disabled={bulkRunning}>
              Cancel
            </Button>
            <Button color="error" variant="contained" onClick={() => void confirmBulkDelete()} disabled={bulkRunning}>
              Delete
            </Button>
          </>
        }
      />
    </Box>
  );
};

export default ApplicationsView;
