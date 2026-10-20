"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Box, Button, Skeleton, Typography } from "@mui/material";
import { Add as AddIcon, SendOutlined as SendIcon } from "@mui/icons-material";
import JobsDialog from "@/components/jobs/JobsDialog";
import type { Application } from "@/lib/api/applications";
import { useApplications } from "@/hooks/useApplications";
import { CV_LIST_LIMIT, useCvList } from "@/hooks/useCvList";
import { useSnackbar } from "@/hooks/useSnackbar";
import { NO_CV_FILTER } from "../cv-management/cvRoutes";
import ApplicationsBoard, { BOARD_COLUMN_MIN_WIDTH } from "../applications/board/ApplicationsBoard";
import { CARD_ATTR, CARD_TITLE_ATTR } from "../applications/board/ApplicationBoardCard";
import ApplicationsToolbar, { cvFilterLabel } from "../applications/ApplicationsToolbar";
import ApplicationDrawer from "../applications/ApplicationDrawer";
import AddApplicationDialog from "../applications/AddApplicationDialog";
import CVHeaderCard, { useCvMetadata } from "../applications/CVHeaderCard";
import JobSearchSummary from "../applications/summary/JobSearchSummary";
import { matchesFlowNode, type FlowNodeId } from "../applications/summary/jobSearchFlow";
import { useApplicationsUrlState } from "../applications/useApplicationsUrlState";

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

/** Sent with the filtered CV, or without one (`NO_CV_FILTER`); every application without a filter. */
const matchesCvFilter = (application: Application, cvFilter: string | null) =>
  cvFilter === null ||
  (cvFilter === NO_CV_FILTER ? application.cv_metadata_id === null : application.cv_metadata_id === cvFilter);

/** The search over company, job title and the CV's name (lower case). */
const matchesSearch = (application: Application, query: string) =>
  !query ||
  [application.company_name, application.job_title, application.cv?.cv_name].some((text) =>
    text?.toLowerCase().includes(query)
  );

/** The page while the applications load: the summary and the four columns. */
function LoadingBoard() {
  return (
    <Box aria-busy sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Skeleton variant="rounded" height={180} />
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
    </Box>
  );
}

/**
 * ApplicationsView Component
 *
 * The Applications page (/dashboard/applications, desktop): every
 * application of the user as a board. From the top: the title with "Add
 * application"; the toolbar (search, the CV filter, the chart's filter
 * pill); the CV's card when the page is filtered to one CV; the job search
 * summary of the applications in scope; the board, which the chart's
 * selected node filters further. A card opens the application in a drawer.
 *
 * The CV filter lives in the URL (`?cv=<id>`, `?cv=none`): the My CVs
 * gallery's "Applications" action and the CV List panel set it. The open
 * application is in the URL too (`?application=<id>`), and when the drawer
 * closes focus goes back to its card.
 */
const ApplicationsView: React.FC = () => {
  const { applications, error, isLoading, moveApplication, create, update, remove, refresh } = useApplications();
  const { data: cvs } = useCvList();
  const { cvFilter, applicationId, setCvFilter, openApplication, closeApplication } = useApplicationsUrlState();
  const { showSnackbar } = useSnackbar();
  const [search, setSearch] = useState("");
  const [chartFilter, setChartFilter] = useState<FlowNodeId | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Application | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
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

  // The toolbar's filters scope the chart and the board; the chart's node, the board only.
  const inScope = useMemo(
    () =>
      applications.filter(
        (application) => matchesCvFilter(application, cvFilter) && matchesSearch(application, query)
      ),
    [applications, cvFilter, query]
  );
  // A new scope (CV filter or search) where the chart's node is empty drops it: the board never
  // shows nothing only because of it.
  const scopeKey = `${cvFilter ?? ""}\n${query}`;
  const [chartScopeKey, setChartScopeKey] = useState(scopeKey);
  if (scopeKey !== chartScopeKey) {
    setChartScopeKey(scopeKey);
    if (chartFilter && !inScope.some((application) => matchesFlowNode(chartFilter, application))) setChartFilter(null);
  }
  const onBoard = useMemo(
    () => (chartFilter ? inScope.filter((application) => matchesFlowNode(chartFilter, application)) : inScope),
    [inScope, chartFilter]
  );

  const scope =
    cvFilter === null
      ? "All your applications"
      : cvFilter === NO_CV_FILTER
        ? "Applications sent without a CV"
        : filteredCvDeleted
          ? "Applications sent with a deleted CV"
          : `Applications sent with ${cvFilterLabel(cvFilter, cvs, cvFilterName)}`;
  const caption = query ? `${scope}, matching "${search.trim()}"` : scope;

  // Focus goes back to the card of the application the drawer showed (it may be in another column now).
  const shownIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (applicationId) {
      shownIdRef.current = applicationId;
      return;
    }
    const id = shownIdRef.current;
    shownIdRef.current = null;
    if (!id) return;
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

  const renderContent = () => {
    if (isLoading && applications.length === 0) return <LoadingBoard />;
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
    if (applications.length === 0) {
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
    return (
      <>
        <JobSearchSummary
          applications={inScope}
          selectedNodeId={chartFilter}
          onSelectNode={setChartFilter}
          caption={caption}
          emptyMessage="No applications match these filters."
        />
        <ApplicationsBoard
          applications={onBoard}
          onMove={(id, status) => void moveApplication(id, status)}
          onOpen={openApplication}
          onDelete={askToDelete}
        />
      </>
    );
  };

  return (
    <Box sx={{ height: "100%", overflow: "auto", bgcolor: "background.default" }}>
      <Box sx={{ px: { xs: 2, sm: 3 }, pt: { xs: 2, sm: 3 }, pb: 3, display: "flex", flexDirection: "column", gap: 2 }}>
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
    </Box>
  );
};

export default ApplicationsView;
