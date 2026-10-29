"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Link, Skeleton } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import CollectionLayout from "@/components/ui/patterns/CollectionLayout";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import { useCVTags } from "../cv-management/hooks/useCVTags";
import { CVSearchField, useCVFiltering } from "../cv-management/hooks/useCVFiltering";
import { NEW_CV_PATH, applicationsPath, cvPath } from "../cv-management/cvRoutes";
import { useCvList } from "@/hooks/useCvList";
import { useCvActions } from "@/hooks/useCvActions";
import { useCVManagementStore } from "@/store/cvManagementStore";
import { groupCvs } from "./groupCvs";
import { isEditableTarget, useSelection } from "@/hooks/useSelection";
import { useBulkCvActions } from "./useBulkCvActions";
import CVGalleryToolbar from "./CVGalleryToolbar";
import CVGalleryGroup, { CV_CARD_MIN_WIDTH, CV_GRID_SX } from "./CVGalleryGroup";
import CVGalleryCard, { CVGalleryCardActions } from "./CVGalleryCard";
import CVBulkActionBar, { galleryBottomPadding } from "./CVBulkActionBar";
import CVTagsDialog, { TagsMode } from "./CVTagsDialog";

/** The gallery's search also matches the job title and company (the panel: the name only). */
const GALLERY_SEARCH_FIELDS: readonly CVSearchField[] = ["cv_name", "job_title", "company_name"];

/** Spans every column of the collection's grid (a group, a message). */
const fullRowSx = { gridColumn: "1 / -1", minWidth: 0 } as const;

/**
 * CVGalleryView Component
 *
 * The All CVs page of My CVs (`CollectionLayout`): every CV as a card
 * (`CVGalleryCard`), in one grid or, when the View menu groups them, in
 * collapsible groups; with search, the status chips, the View menu (sort,
 * group by, favorites and tags) and multi-select bulk actions. Archived CVs
 * stay hidden unless the Archived chip asks for them. A card's Delete is
 * confirmed inline in its menu.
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
  const { duplicateCv, archiveCv, deleteCv, toggleFavorite, downloadCv } = useCvActions();
  const { availableTags } = useCVTags(cvs);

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

  const selection = useSelection(renderedIds);
  const { selectedIds, setMany } = selection;
  // Succeeded CVs leave the selection; the failed ones stay selected for a retry.
  const deselect = useCallback((ids: string[]) => setMany(ids, false), [setMany]);
  const { run: runBulk, running } = useBulkCvActions({ onSucceeded: deselect });

  // A finished action can take the focused control with it (the bar once
  // nothing is selected, the bar's delete confirm, the tags dialog, a tile):
  // the focus then comes back here instead of falling to the page.
  const containerRef = useRef<HTMLDivElement>(null);
  const [refocusPending, setRefocusPending] = useState(false);
  const run: typeof runBulk = async (...args) => {
    const result = await runBulk(...args);
    setRefocusPending(true);
    return result;
  };
  useEffect(() => {
    if (!refocusPending || tagsDialogOpen) return;
    setRefocusPending(false);
    const container = containerRef.current;
    if (container && !container.contains(document.activeElement)) container.focus();
  }, [refocusPending, tagsDialogOpen]);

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
    onApplications: (cvId) => router.push(applicationsPath(cvId)),
    onFavoriteToggle: handleFavoriteToggle,
    onDownload: (cvId) => void downloadCv(cvId),
    onDuplicate: (cvId) => void duplicateCv(cvId),
    onArchive: (cvId) => void archiveCv(cvId),
    onRestore: (cvId) => void run("restore", [cvId]),
    onDelete: (cvId) => void deleteCv(cvId),
  };

  const handleTagsSubmit = async (mode: TagsMode, tags: string[]) => {
    const result = await run(mode === "add" ? "add_tags" : "remove_tags", allSelectedIds(), tags);
    if (result) setTagsDialogOpen(false);
  };

  // Esc and Ctrl/Cmd+A, for keys pressed in the gallery itself: not in a
  // field, and not in a dialog or menu (those render outside this box).
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (tagsDialogOpen || running) return;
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
        <Box aria-busy sx={{ ...fullRowSx, ...CV_GRID_SX }}>
          {Array.from({ length: 8 }, (_, i) => (
            <Box
              key={i}
              sx={(theme) => ({
                border: 1,
                borderColor: "divider",
                borderRadius: `${theme.tokens.radius.lg}px`,
                overflow: "hidden",
              })}
            >
              <Skeleton variant="rectangular" height={210} />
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
          sx={fullRowSx}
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
      return (
        <Box sx={fullRowSx}>
          {(cvs?.length ?? 0) > 0 ? (
            <EmptyState
              icon={<DescriptionOutlinedIcon />}
              title="No CVs match these filters"
              description="Try adjusting your filters."
            />
          ) : (
            <EmptyState
              icon={<DescriptionOutlinedIcon />}
              title="No CVs yet"
              description="Create your first CV to get started."
              action={{ label: "New CV", href: NEW_CV_PATH }}
            />
          )}
        </Box>
      );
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
      <Box
        sx={{
          flex: 1,
          overflow: "auto",
          // While selecting, the floating selection bar covers the bottom: the last row stays clear of it.
          pb: galleryBottomPadding(selecting),
        }}
      >
        <CollectionLayout
          minCardWidth={CV_CARD_MIN_WIDTH}
          header={
            <PageHeader
              title="My CVs"
              description={
                cvs && (
                  <>
                    {countText}
                    {hiddenArchivedCount > 0 && (
                      <>
                        {" · "}
                        <Link
                          component="button"
                          variant="body2"
                          onClick={() => setStatusFilter([CvStatus.ARCHIVED])}
                          sx={{ verticalAlign: "baseline" }}
                        >
                          Show {hiddenArchivedCount} archived
                        </Link>
                      </>
                    )}
                  </>
                )
              }
              actions={
                <Button component={NextLink} href={NEW_CV_PATH} variant="contained" startIcon={<AddIcon />}>
                  New CV
                </Button>
              }
            />
          }
          toolbar={<CVGalleryToolbar gallery={gallery} availableTags={availableTags} />}
        >
          {renderContent()}
        </CollectionLayout>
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
          onDelete={() => void run("delete", allSelectedIds())}
        />
      )}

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
