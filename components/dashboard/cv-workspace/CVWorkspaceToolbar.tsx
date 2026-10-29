"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import UndoIcon from "@mui/icons-material/Undo";
import RedoIcon from "@mui/icons-material/Redo";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import ViewDayOutlinedIcon from "@mui/icons-material/ViewDayOutlined";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import CheckIcon from "@mui/icons-material/Check";
import DownloadIcon from "@mui/icons-material/Download";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EntityMenu from "@/components/ui/EntityMenu";
import { CvStatus, type CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { applicationsPath } from "@/components/dashboard/cv-management/cvRoutes";
import { useCVPreviewStore, useCVPreviewStoreInstance } from "@/store/cvPreview/CVPreviewProvider";
import * as selectors from "@/store/cvPreview/selectors";
import { ZOOM_LEVELS } from "@/store/cvPreview/types";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { selectCanRedo, selectCanReset, selectCanUndo } from "@/store/documentEditingStore/selectors";

export interface CVWorkspaceToolbarProps {
  cvData: CvWithTemplate;
  /** Turns off edit mode on the page for this element (before undo, redo or reset). */
  onEditModeCancel: (elementId: string) => void;
}

/** The CV canvas toolbar: history, zoom, pages, then the CV's actions. */
export default function CVWorkspaceToolbar({ cvData, onEditModeCancel }: CVWorkspaceToolbarProps) {
  const router = useRouter();
  const cvId = cvData.id;
  const [confirmingReset, setConfirmingReset] = useState(false);
  const resetRef = useRef<HTMLButtonElement>(null);
  const wasConfirmingReset = useRef(false);

  const zoom = useCVPreviewStore(selectors.selectZoom);
  const totalPages = useCVPreviewStore(selectors.selectTotalPages);
  const showPageBreaks = useCVPreviewStore(selectors.selectShowPageBreaks);
  const isFinalizing = useCVPreviewStore(selectors.selectIsFinalizing);
  const isBusy = useCVPreviewStore(selectors.selectIsPerformingAction);
  const store = useCVPreviewStoreInstance();
  const { zoomIn, zoomOut, resetZoom, togglePageBreaks, finalize, download, toggleFavorite, duplicate, archive } =
    store.getState();

  const canUndo = useDocumentEditingStore(selectCanUndo(cvId));
  const canRedo = useDocumentEditingStore(selectCanRedo(cvId));
  const canReset = useDocumentEditingStore(selectCanReset(cvId));

  /** Leaves edit mode on the page, then runs a history action. */
  const withEditEnded = useCallback(
    (action: (docId: string) => void) => {
      const state = useDocumentEditingStore.getState();
      const editing = state.getInlineEditState(cvId);
      if (editing?.isEditingMode && editing.currentEditElement) onEditModeCancel(editing.currentEditElement);
      state.cancelEdit(cvId);
      action(cvId);
    },
    [cvId, onEditModeCancel]
  );

  const handleUndo = useCallback(() => {
    if (canUndo) withEditEnded(useDocumentEditingStore.getState().undo);
  }, [canUndo, withEditEnded]);
  const handleRedo = useCallback(() => {
    if (canRedo) withEditEnded(useDocumentEditingStore.getState().redo);
  }, [canRedo, withEditEnded]);

  // Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y, outside text fields.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) handleRedo();
        else handleUndo();
      } else if (key === "y") {
        event.preventDefault();
        handleRedo();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  // Keep or Escape on the reset confirm puts the focus back on Reset.
  useEffect(() => {
    if (!confirmingReset && wasConfirmingReset.current) resetRef.current?.focus();
    wasConfirmingReset.current = confirmingReset;
  }, [confirmingReset]);

  const run = (action: () => Promise<void>) => {
    action().catch(() => undefined);
  };

  const isFinalized = cvData.status === CvStatus.FINALIZED;
  const applications = cvData.application_count ?? 0;
  const zoomIndex = ZOOM_LEVELS.indexOf(zoom);

  return (
    <>
      <Tooltip title="Undo (Ctrl+Z)">
        <span>
          <IconButton size="small" aria-label="Undo" onClick={handleUndo} disabled={!canUndo}>
            <UndoIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Redo (Ctrl+Y)">
        <span>
          <IconButton size="small" aria-label="Redo" onClick={handleRedo} disabled={!canRedo}>
            <RedoIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      {confirmingReset ? (
        <Box
          role="group"
          aria-label="Reset all changes"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            setConfirmingReset(false);
          }}
          sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
        >
          <Typography variant="caption">Reset all changes?</Typography>
          <Button
            size="small"
            color="error"
            onClick={() => {
              withEditEnded(useDocumentEditingStore.getState().reset);
              setConfirmingReset(false);
            }}
          >
            Reset
          </Button>
          <Button size="small" color="inherit" autoFocus onClick={() => setConfirmingReset(false)}>
            Keep
          </Button>
        </Box>
      ) : (
        <Tooltip title="Reset all changes">
          <span>
            <IconButton
              ref={resetRef}
              size="small"
              aria-label="Reset all changes"
              onClick={() => setConfirmingReset(true)}
              disabled={!canReset}
            >
              <RestartAltIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      )}

      <Box sx={{ width: "1px", alignSelf: "stretch", bgcolor: "divider", mx: 0.5 }} />

      <Tooltip title="Zoom out">
        <span>
          <IconButton size="small" aria-label="Zoom out" onClick={zoomOut} disabled={zoomIndex <= 0}>
            <ZoomOutIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Reset zoom">
        <Button
          size="small"
          color="inherit"
          onClick={resetZoom}
          aria-label={`Zoom ${Math.round(zoom * 100)}%, reset`}
          sx={(theme) => ({ minWidth: 0, px: 0.75, fontFamily: theme.tokens.font.mono, typography: "caption" })}
        >
          {Math.round(zoom * 100)}%
        </Button>
      </Tooltip>
      <Tooltip title="Zoom in">
        <span>
          <IconButton size="small" aria-label="Zoom in" onClick={zoomIn} disabled={zoomIndex >= ZOOM_LEVELS.length - 1}>
            <ZoomInIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={showPageBreaks ? "Hide page breaks" : "Show page breaks"}>
        <IconButton
          size="small"
          aria-label="Show page breaks"
          aria-pressed={showPageBreaks}
          onClick={togglePageBreaks}
          color={showPageBreaks ? "primary" : "default"}
        >
          <ViewDayOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={(theme) => ({ fontFamily: theme.tokens.font.mono, whiteSpace: "nowrap" })}
      >
        {totalPages} {totalPages === 1 ? "page" : "pages"}
      </Typography>

      <Box sx={{ flex: 1 }} />

      <AddToChatButton
        item={{
          id: `cv-${cvId}`,
          type: "cv",
          data: {
            cvId,
            cvName: cvData.cv_name,
            jobTitle: cvData.job_title,
            companyName: cvData.company_name,
            jobDescription: cvData.job_description,
            jobPostUrl: cvData.job_post_url,
            templateId: cvData.template_id,
            status: cvData.status,
          },
          label: cvData.cv_name || "Untitled CV",
        }}
      />
      <Tooltip title={cvData.is_favorite ? "Remove from favorites" : "Add to favorites"}>
        <span>
          <IconButton
            size="small"
            aria-label="Favorite"
            aria-pressed={!!cvData.is_favorite}
            onClick={() => run(toggleFavorite)}
            disabled={isBusy}
            sx={{ color: cvData.is_favorite ? "error.main" : "text.secondary" }}
          >
            {cvData.is_favorite ? <FavoriteIcon fontSize="small" /> : <FavoriteBorderIcon fontSize="small" />}
          </IconButton>
        </span>
      </Tooltip>
      <Button
        size="small"
        variant="contained"
        onClick={() => run(isFinalized ? download : finalize)}
        disabled={isFinalizing || isBusy}
        startIcon={
          isFinalizing ? (
            <CircularProgress size={14} color="inherit" />
          ) : isFinalized ? (
            <DownloadIcon fontSize="small" />
          ) : (
            <CheckIcon fontSize="small" />
          )
        }
      >
        {isFinalized ? "Download PDF" : "Finalize and PDF"}
      </Button>
      <EntityMenu
        entityName="CV"
        actions={[
          { label: "Duplicate", onClick: () => run(duplicate) },
          { label: `Applications (${applications})`, onClick: () => router.push(applicationsPath(cvId)) },
          { label: "Archive", onClick: () => run(archive) },
        ]}
        onDelete={() => run(store.getState().delete)}
      />
    </>
  );
}
