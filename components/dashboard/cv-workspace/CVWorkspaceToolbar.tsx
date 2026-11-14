"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import UndoIcon from "@mui/icons-material/Undo";
import RedoIcon from "@mui/icons-material/Redo";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import ViewDayOutlinedIcon from "@mui/icons-material/ViewDayOutlined";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import CheckIcon from "@mui/icons-material/Check";
import DownloadIcon from "@mui/icons-material/Download";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EntityMenu from "@/components/ui/EntityMenu";
import InlineConfirm from "@/components/ui/InlineConfirm";
import { CvStatus, type CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { applicationsPath } from "@/components/dashboard/cv-management/cvRoutes";
import { useCVPreviewStore, useCVPreviewStoreInstance } from "@/store/cvPreview/CVPreviewProvider";
import * as selectors from "@/store/cvPreview/selectors";
import { MAX_ZOOM, MIN_ZOOM } from "@/store/cvPreview/types";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { selectCanRedo, selectCanUndo } from "@/store/documentEditingStore/selectors";
import { isPhotoRequired } from "@/hooks/useCvActions";
import { usePhotoStore } from "@/store/photoStore";
import PhotoRequiredConfirm from "./PhotoRequiredConfirm";

/**
 * Where the CV's changes are: on their way, saved, not saved (with Retry), or
 * refused because the CV changed elsewhere (with Reload).
 */
export type CvSaveStatus = "saving" | "saved" | "failed" | "conflict";

export interface CVWorkspaceToolbarProps {
  cvData: CvWithTemplate;
  /** Turns off edit mode on the page for this element (before undo, redo or reset). */
  onEditModeCancel: (elementId: string) => void;
  saveStatus: CvSaveStatus;
  onRetrySave: () => void;
  /** Changed elsewhere: puts the server's CV in place of the unsaved changes. */
  onReload: () => void;
  /** Puts the CV back as it was when it opened, as one step Undo takes back. */
  onReset: () => void;
  /** Curri's changes waiting on the page for Accept or Undo. */
  pendingChanges: number;
  onAcceptAll: () => void;
  /** How many of the posting's keywords the CV's text holds; null or absent without a posting's keywords. */
  keywordCoverage?: { matched: number; total: number } | null;
  /** Curri is writing this CV: its status takes the save status's place. */
  writing?: boolean;
  /**
   * After a run that wrote this CV and ended by itself: Apply and track adds the application
   * (`onApply`), or, once the CV has one, Tracked in Applications opens them.
   */
  applyAndTrack?: { tracked: boolean; busy: boolean; onApply: () => void } | null;
}

/** The CV canvas toolbar: history, zoom, pages, the save status, then the CV's actions. */
export default function CVWorkspaceToolbar({
  cvData,
  onEditModeCancel,
  saveStatus,
  onRetrySave,
  onReload,
  onReset,
  pendingChanges,
  onAcceptAll,
  keywordCoverage,
  writing = false,
  applyAndTrack,
}: CVWorkspaceToolbarProps) {
  const router = useRouter();
  const cvId = cvData.id;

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
  // A photo template without a photo: the server refuses to finalize and the confirm asks for it.
  const [askingPhoto, setAskingPhoto] = useState(false);
  // Reset, from the More menu, asks first; it puts the CV back as it opened (Undo takes that back).
  // Its confirm and the photo confirm sit in the same spot, so only one is open.
  const [confirmingReset, setConfirmingReset] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLElement | null>(null);
  const askReset = useCallback(() => {
    moreButtonRef.current = menuRef.current?.querySelector("button") ?? null;
    setAskingPhoto(false);
    setConfirmingReset(true);
  }, []);
  const handleReset = useCallback(() => {
    setConfirmingReset(false);
    withEditEnded(() => onReset());
  }, [withEditEnded, onReset]);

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

  const run = (action: () => Promise<void>) => {
    action().catch(() => undefined);
  };

  const finalizeRef = useRef<HTMLButtonElement>(null);
  // A photo change on its way (here or elsewhere on the page): the PDF would print the old photo.
  const photoChanging = usePhotoStore((state) => state.photoChanging);
  // The framer holds a framing it has not sent yet: it would be missing from the PDF.
  const framePending = usePhotoStore((state) => state.framePending);
  const photoRevision = usePhotoStore((state) => state.photoRevision);
  const templateId = cvData.template_id;
  // The confirm says this template needs a photo: it closes when the photo changes (the page's own pill) or the template does.
  // Its own upload moves the revision too, which is fine: it finalizes from the upload's result, not from being open.
  useEffect(() => {
    setAskingPhoto(false);
  }, [photoRevision, templateId]);
  const finalizeOrAsk = () =>
    finalize().catch((error) => {
      if (isPhotoRequired(error)) {
        setConfirmingReset(false);
        setAskingPhoto(true);
      }
    });
  // The second finalize runs with the button off, so the focus the confirm gave back is lost: it returns when that settles,
  // unless the user moved the focus somewhere meanwhile (a render takes seconds).
  const [refocusFinalize, setRefocusFinalize] = useState(false);
  useEffect(() => {
    if (!refocusFinalize) return;
    setRefocusFinalize(false);
    const active = document.activeElement;
    if (!askingPhoto && (!active || active === document.body)) finalizeRef.current?.focus();
  }, [refocusFinalize, askingPhoto]);
  const finalizeWithPhoto = () => {
    setAskingPhoto(false);
    void finalizeOrAsk().finally(() => setRefocusFinalize(true));
  };

  const isFinalized = cvData.status === CvStatus.FINALIZED;
  const applications = cvData.application_count ?? 0;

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

      <Tooltip title="Zoom out">
        <span>
          <IconButton size="small" aria-label="Zoom out" onClick={zoomOut} disabled={zoom <= MIN_ZOOM}>
            <ZoomOutIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Fit to width">
        <Button
          size="small"
          color="inherit"
          onClick={resetZoom}
          aria-label={`Zoom ${Math.round(zoom * 100)}%, fit to width`}
          sx={(theme) => ({ minWidth: 0, px: 0.75, fontFamily: theme.tokens.font.mono, typography: "caption" })}
        >
          {Math.round(zoom * 100)}%
        </Button>
      </Tooltip>
      <Tooltip title="Zoom in">
        <span>
          <IconButton size="small" aria-label="Zoom in" onClick={zoomIn} disabled={zoom >= MAX_ZOOM}>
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
          sx={{ bgcolor: showPageBreaks ? "primary.soft" : undefined }}
        >
          <ViewDayOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Typography
        variant="caption"
        sx={[{
          color: "text.secondary"
        }, (theme) => ({ fontFamily: theme.tokens.font.mono, whiteSpace: "nowrap" })]}>
        {totalPages} {totalPages === 1 ? "page" : "pages"}
      </Typography>
      <Typography
        role="status"
        variant="caption"
        sx={{
          color: "text.secondary",
          px: 0.75,
          whiteSpace: "nowrap",
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75
        }}>
        {writing && saveStatus !== "conflict" ? (
          <>
            <CircularProgress size={11} thickness={5} color="inherit" aria-hidden />
            Curri is writing
          </>
        ) : (
          <>
            {saveStatus === "saving" && "Saving..."}
            {saveStatus === "saved" && "Saved"}
            {saveStatus === "failed" && "Not saved"}
            {saveStatus === "conflict" && "Changed elsewhere"}
          </>
        )}
      </Typography>
      {!writing && saveStatus === "failed" && (
        <Button size="small" color="inherit" onClick={onRetrySave}>
          Retry
        </Button>
      )}
      {saveStatus === "conflict" && (
        <Tooltip
          title="This CV was saved from another tab or device. Reload it to keep working; changes made here since then are dropped."
          describeChild
        >
          <Button size="small" color="inherit" onClick={onReload}>
            Reload
          </Button>
        </Tooltip>
      )}
      {pendingChanges > 0 && (
        <Tooltip
          title={`Accept Curri's ${pendingChanges === 1 ? "change" : `${pendingChanges} changes`} on the page`}
          describeChild
        >
          <Button size="small" variant="text" onClick={onAcceptAll} sx={{ minWidth: 0, px: 0.75 }}>
            Accept all
          </Button>
        </Tooltip>
      )}

      <Box sx={{ flex: 1 }} />

      {keywordCoverage && keywordCoverage.total > 0 && (
        <Typography
          variant="caption"
          title="The posting's keywords found in this CV"
          sx={(theme) => ({
            px: 1,
            py: 0.625,
            borderRadius: `${theme.tokens.radius.sm}px`,
            bgcolor: "background.alternate",
            color: keywordCoverage.matched === keywordCoverage.total ? "success.text" : "text.secondary",
            fontFamily: theme.tokens.font.mono,
            whiteSpace: "nowrap",
          })}
        >
          Keywords {keywordCoverage.matched}/{keywordCoverage.total}
        </Typography>
      )}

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
      {applyAndTrack &&
        (applyAndTrack.tracked ? (
          <Button size="small" variant="outlined" onClick={() => router.push(applicationsPath(cvId))}>
            Tracked in Applications
          </Button>
        ) : (
          <Tooltip
            title="Download it, then apply on the company site. Curri adds the application to your board."
            describeChild
          >
            {/* A disabled button gets no pointer events: the span keeps the tooltip working while it is busy */}
            <span>
              <Button
                size="small"
                variant="outlined"
                onClick={applyAndTrack.onApply}
                disabled={applyAndTrack.busy}
                endIcon={
                  applyAndTrack.busy ? <CircularProgress size={14} color="inherit" /> : <OpenInNewIcon fontSize="small" />
                }
              >
                Apply and track
              </Button>
            </span>
          </Tooltip>
        ))}
      <Box sx={{ position: "relative", display: "flex" }}>
        <Button
          ref={finalizeRef}
          size="small"
          variant="contained"
          onClick={() => (isFinalized ? run(download) : finalizeOrAsk())}
          disabled={isFinalizing || isBusy || askingPhoto || photoChanging || framePending}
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
        {askingPhoto && (
          <Box
            sx={(theme) => ({
              position: "absolute",
              top: "100%",
              right: 0,
              mt: 1,
              width: theme.spacing(40),
              maxWidth: "calc(100vw - 32px)",
              zIndex: theme.zIndex.appBar,
              borderRadius: `${theme.tokens.radius.md}px`,
              boxShadow: theme.tokens.shadow.md,
            })}
          >
            <PhotoRequiredConfirm
              cvId={cvId}
              returnFocusRef={finalizeRef}
              onClose={() => setAskingPhoto(false)}
              onUploaded={finalizeWithPhoto}
            />
          </Box>
        )}
      </Box>
      <Box ref={menuRef} sx={{ position: "relative", display: "flex" }}>
        <EntityMenu
          entityName="CV"
          actions={[
            { label: "Reset all changes", onClick: askReset, disabled: !canUndo },
            { label: "Duplicate", onClick: () => run(duplicate) },
            { label: `Applications (${applications})`, onClick: () => router.push(applicationsPath(cvId)) },
            { label: "Archive", onClick: () => run(archive) },
          ]}
          onDelete={() => run(store.getState().delete)}
        />
        {confirmingReset && (
          <Box
            sx={(theme) => ({
              position: "absolute",
              top: "100%",
              right: 0,
              mt: 1,
              width: theme.spacing(40),
              maxWidth: "calc(100vw - 32px)",
              zIndex: theme.zIndex.appBar,
              borderRadius: `${theme.tokens.radius.md}px`,
              boxShadow: theme.tokens.shadow.md,
            })}
          >
            <InlineConfirm
              label="Reset all changes"
              onClose={() => setConfirmingReset(false)}
              returnFocusRef={moreButtonRef}
              actions={
                <>
                  <Button size="small" variant="outlined" onClick={handleReset}>
                    Reset
                  </Button>
                  <Button size="small" onClick={() => setConfirmingReset(false)}>
                    Keep
                  </Button>
                </>
              }
            >
              <Typography variant="body2">Reset all changes since you opened this CV?</Typography>
            </InlineConfirm>
          </Box>
        )}
      </Box>
    </>
  );
}
