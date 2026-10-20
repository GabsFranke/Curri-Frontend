"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Link, Skeleton, Typography } from "@mui/material";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import CVListEmpty from "../cv-management/CVListEmpty";
import { useCVTags } from "../cv-management/hooks/useCVTags";
import { CVSearchField, useCVFiltering } from "../cv-management/hooks/useCVFiltering";
import { APPLICATIONS_PATH, cvPath } from "../cv-management/cvRoutes";
import { useCvList } from "@/hooks/useCvList";
import { useCvActions } from "@/hooks/useCvActions";
import { useCVManagementStore } from "@/store/cvManagementStore";
import { useCvViewStore } from "@/store/cvViewStore";
import { groupCvs } from "./groupCvs";
import { useCvSelection } from "./useCvSelection";
import { useBulkCvActions } from "./useBulkCvActions";
import CVGalleryToolbar from "./CVGalleryToolbar";
import CVGalleryGroup, { GALLERY_GRID_SX } from "./CVGalleryGroup";
import CVGalleryCard, { CVGalleryCardActions } from "./CVGalleryCard";
import CVBulkActionBar, { CVBulkDeleteDialog, galleryBottomPadding } from "./CVBulkActionBar";
import CVTagsDialog, { TagsMode } from "./CVTagsDialog";

/** The gallery's search also matches the job title and company (the panel: the name only). */
const GALLERY_SEARCH_FIELDS: readonly CVSearchField[] = ["cv_name", "job_title", "company_name"];

/** Typing in a field: the gallery's shortcuts leave the keys alone. */
const isEditableTarget = (target: HTMLElement) => {
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) {
    return !["checkbox", "radio", "button", "submit", "reset"].includes(target.type);
  }
  return false;
};

/**
 * CVGalleryView Component
 *
 * The All CVs tab of My CVs: every CV as a tile, in collapsible groups
 * (Latest first by default), with search, filters, sort, group by and
 * multi-select bulk actions. Archived CVs stay hidden unless the status
 * filter asks for them.
 *
 * Selection: click a tile's checkbox (or Shift / Ctrl / Cmd click a tile);
 * while anything is selected a click toggles, Shift+click adds a range,
 * Ctrl/Cmd+A selects every shown CV and Esc clears.
 */
const CVGalleryView: React.FC = () => {
  const router = useRouter();
  const { data: cvs, error, isLoading, mutate } = useCvList();
  const gallery = useCVManagementStore((state) => state.gallery);
  const setSelectedCv = useCVManagementStore((state) => state.setSelectedCv);
  const setStatusFilter = useCVManagementStore((state) => state.setGalleryStatusFilter);
  const toggleGroupCollapsed = useCVManagementStore((state) => state.toggleGalleryGroupCollapsed);
  const openCvIds = useCvViewStore((state) => state.openCvIds);
  const { duplicateCv, archiveCv, deleteCv, toggleFavorite } = useCvActions();
  const { availableTags } = useCVTags(cvs);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [tagsDialogOpen, setTagsDialogOpen] = useState(false);

  const { filteredAndSortedCvs } = useCVFiltering({
    cvs,
    filters: gallery.filters,
    sortBy: gallery.sortBy,
    sortOrder: gallery.sortOrder,
    searchFields: GALLERY_SEARCH_FIELDS,
  });

  // Archived CVs show only when the status filter includes ARCHIVED.
  const showArchived = gallery.filters.status.includes(CvStatus.ARCHIVED);
  const shownCvs = useMemo(
    () =>
      showArchived
        ? filteredAndSortedCvs
        : filteredAndSortedCvs.filter((cv) => cv.status !== CvStatus.ARCHIVED),
    [filteredAndSortedCvs, showArchived]
  );
  const hiddenArchivedCount = filteredAndSortedCvs.length - shownCvs.length;

  const groups = useMemo(
    () => groupCvs(shownCvs, gallery.groupBy, gallery.sortBy, new Date()),
    [shownCvs, gallery.groupBy, gallery.sortBy]
  );
  const showHeaders = gallery.groupBy !== "none";
  const collapsedKeys = useMemo(() => new Set(gallery.collapsedGroups), [gallery.collapsedGroups]);
  const isCollapsed = useCallback(
    (groupKey: string) => showHeaders && collapsedKeys.has(groupKey),
    [showHeaders, collapsedKeys]
  );

  // The CVs on screen, in render order: what selection, ranges and select-all work on.
  const renderedIds = useMemo(
    () =>
      cvs === undefined
        ? undefined
        : groups.flatMap((group) => (isCollapsed(group.key) ? [] : group.cvs.map((cv) => cv.id))),
    [cvs, groups, isCollapsed]
  );
  // Where each expanded group's first tile sits in `renderedIds`.
  const groupOffsets = useMemo(() => {
    const offsets = new Map<string, number>();
    let offset = 0;
    for (const group of groups) {
      offsets.set(group.key, offset);
      if (!isCollapsed(group.key)) offset += group.cvs.length;
    }
    return offsets;
  }, [groups, isCollapsed]);

  const selection = useCvSelection(renderedIds);
  const { selectedIds, setMany } = selection;
  // Succeeded CVs leave the selection; the failed ones stay selected for a retry.
  const deselect = useCallback((ids: string[]) => setMany(ids, false), [setMany]);
  const { run: runBulk, running } = useBulkCvActions({ onSucceeded: deselect });

  // A finished action can take the focused control with it (the bar once
  // nothing is selected, a dialog, a tile): the focus then comes back here
  // instead of falling to the page.
  const containerRef = useRef<HTMLDivElement>(null);
  const [refocusPending, setRefocusPending] = useState(false);
  const run: typeof runBulk = async (...args) => {
    const result = await runBulk(...args);
    setRefocusPending(true);
    return result;
  };
  useEffect(() => {
    if (!refocusPending || deleteDialogOpen || tagsDialogOpen) return;
    setRefocusPending(false);
    const container = containerRef.current;
    if (container && !container.contains(document.activeElement)) container.focus();
  }, [refocusPending, deleteDialogOpen, tagsDialogOpen]);

  const selectedCvs = useMemo(
    () => (cvs ?? []).filter((cv) => selectedIds.has(cv.id)),
    [cvs, selectedIds]
  );
  const selectionTags = useMemo(
    () => [...new Set(selectedCvs.flatMap((cv) => cv.tags ?? []))].sort(),
    [selectedCvs]
  );
  const selecting = selectedIds.size > 0;

  const idsWhere = (keep: (cv: CvMetadata) => boolean) => selectedCvs.filter(keep).map((cv) => cv.id);
  const allSelectedIds = () => selectedCvs.map((cv) => cv.id);

  const handleFavoriteToggle = async (cvId: string, currentValue: boolean) => {
    // Optimistic, then the server's answer (toggleFavorite reports failures itself).
    void mutate(
      (current) => current?.map((cv) => (cv.id === cvId ? { ...cv, is_favorite: !currentValue } : cv)),
      false
    );
    await toggleFavorite(cvId, currentValue);
    void mutate();
  };

  const cardActions: CVGalleryCardActions = {
    onSelectClick: (cvId, range, position) =>
      range ? selection.selectRange(cvId, position) : selection.toggle(cvId, position),
    onOpen: (cvId) => {
      setSelectedCv(cvId);
      router.push(cvPath(cvId));
    },
    onApplications: (cvId) => {
      setSelectedCv(cvId);
      router.push(APPLICATIONS_PATH);
    },
    onFavoriteToggle: handleFavoriteToggle,
    onDuplicate: (cvId) => void duplicateCv(cvId),
    onArchive: (cvId) => void archiveCv(cvId),
    onRestore: (cvId) => void run("restore", [cvId]),
    onDelete: (cvId) => void deleteCv(cvId),
  };

  const handleTagsSubmit = async (mode: TagsMode, tags: string[]) => {
    const result = await run(mode === "add" ? "add_tags" : "remove_tags", allSelectedIds(), tags);
    if (result) setTagsDialogOpen(false);
  };

  const handleDeleteConfirm = async () => {
    await run("delete", allSelectedIds());
    setDeleteDialogOpen(false);
  };

  // Esc and Ctrl/Cmd+A, for keys pressed in the gallery itself: not in a
  // field, and not in a dialog or menu (those render outside this box).
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (deleteDialogOpen || tagsDialogOpen || running) return;
    if (!event.currentTarget.contains(target) || isEditableTarget(target)) return;
    if (event.key === "Escape" && selecting) {
      event.preventDefault();
      selection.clear();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      selection.selectAll();
    }
  };

  const renderContent = () => {
    if (isLoading && !cvs) {
      return (
        <Box sx={GALLERY_GRID_SX}>
          {Array.from({ length: 8 }, (_, i) => (
            <Box key={i} sx={{ border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
              <Skeleton variant="rectangular" sx={{ aspectRatio: "5 / 4", height: "auto" }} />
              <Box sx={{ p: 1.5 }}>
                <Skeleton variant="text" width="80%" />
                <Skeleton variant="text" width="45%" />
              </Box>
            </Box>
          ))}
        </Box>
      );
    }
    if (error && !cvs) {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => mutate()} sx={{ fontWeight: 600 }}>
              Retry
            </Button>
          }
        >
          {error.message || "Failed to load CVs. Please try again."}
        </Alert>
      );
    }
    if (groups.length === 0) {
      return <CVListEmpty hasActiveFilters={(cvs?.length ?? 0) > 0} />;
    }
    return groups.map((group) => (
      <CVGalleryGroup
        key={group.key}
        group={group}
        showHeader={showHeaders}
        collapsed={isCollapsed(group.key)}
        onToggleCollapsed={toggleGroupCollapsed}
        selectedIds={selectedIds}
        selecting={selecting}
        onSelectGroup={selection.setMany}
        renderCard={(cv, index) => (
          <CVGalleryCard
            cv={cv}
            position={(groupOffsets.get(group.key) ?? 0) + index}
            selected={selectedIds.has(cv.id)}
            selecting={selecting}
            isOpen={openCvIds.includes(cv.id)}
            actions={cardActions}
          />
        )}
      />
    ));
  };

  // The count leaves out the archived CVs it hides (they have their own "Show N archived").
  const baseCount = (cvs?.length ?? 0) - (showArchived ? 0 : (cvs ?? []).filter((cv) => cv.status === CvStatus.ARCHIVED).length);
  const countText =
    shownCvs.length === baseCount
      ? `${baseCount} ${baseCount === 1 ? "CV" : "CVs"}`
      : `Showing ${shownCvs.length} of ${baseCount} CVs`;
  /** The page column, as on Jobs For You. */
  const columnSx = { maxWidth: 1400, mx: "auto", width: "100%" } as const;

  return (
    <Box
      ref={containerRef}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      sx={{
        position: "relative",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        bgcolor: "background.default",
        outline: "none",
      }}
    >
      <Box sx={{ px: { xs: 2, sm: 3 }, pt: { xs: 2, sm: 3 }, pb: 2 }}>
        <Box sx={{ ...columnSx, display: "flex", flexDirection: "column", gap: 2 }}>
          <Box sx={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 1.5, rowGap: 0.5 }}>
            <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
              My CVs
            </Typography>
            {cvs && (
              <Typography variant="body2" color="text.secondary">
                {countText}
              </Typography>
            )}
            {hiddenArchivedCount > 0 && (
              <Link
                component="button"
                variant="body2"
                onClick={() => setStatusFilter([CvStatus.ARCHIVED])}
                sx={{ verticalAlign: "baseline" }}
              >
                Show {hiddenArchivedCount} archived
              </Link>
            )}
          </Box>
          <CVGalleryToolbar gallery={gallery} availableTags={availableTags} />
        </Box>
      </Box>

      <Box
        sx={{
          flex: 1,
          overflow: "auto",
          px: { xs: 2, sm: 3 },
          pt: 1,
          // Below md the bottom navigation, below lg the chat button cover the page's bottom;
          // while selecting, the floating selection bar too.
          pb: galleryBottomPadding(selecting),
        }}
      >
        <Box sx={columnSx}>{renderContent()}</Box>
      </Box>

      {selecting && (
        <CVBulkActionBar
          selectedCvs={selectedCvs}
          disabled={running}
          onSelectAll={selection.selectAll}
          onClear={selection.clear}
          onFavorite={() => void run("favorite", allSelectedIds())}
          onUnfavorite={() => void run("unfavorite", allSelectedIds())}
          onTags={() => setTagsDialogOpen(true)}
          onArchive={() => void run("archive", idsWhere((cv) => cv.status !== CvStatus.ARCHIVED))}
          onRestore={() => void run("restore", idsWhere((cv) => cv.status === CvStatus.ARCHIVED))}
          onDelete={() => setDeleteDialogOpen(true)}
        />
      )}

      <CVBulkDeleteDialog
        open={deleteDialogOpen}
        cvs={selectedCvs}
        running={running}
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteConfirm}
      />

      <CVTagsDialog
        open={tagsDialogOpen}
        cvCount={selectedCvs.length}
        availableTags={availableTags}
        selectionTags={selectionTags}
        running={running}
        onClose={() => setTagsDialogOpen(false)}
        onSubmit={handleTagsSubmit}
      />
    </Box>
  );
};

export default CVGalleryView;
