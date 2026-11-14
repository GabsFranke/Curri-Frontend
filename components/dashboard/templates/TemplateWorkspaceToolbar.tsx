"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import UndoIcon from "@mui/icons-material/Undo";
import RedoIcon from "@mui/icons-material/Redo";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EntityMenu from "@/components/ui/EntityMenu";
import InlineEditable from "@/components/ui/InlineEditable";
import { templateChatItem } from "@/store/chatContextStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { selectCanRedo, selectCanReset, selectCanUndo } from "@/store/documentEditingStore/selectors";
import { useTemplatePreviewStore, useTemplatePreviewStoreInstance } from "@/store/templatePreview/TemplatePreviewProvider";
import { selectZoom } from "@/store/templatePreview/selectors";
import { MAX_ZOOM, MIN_ZOOM } from "@/store/cvPreview/types";
import { fadeIn } from "@/lib/motion";
import type { Template } from "@/types/style.types";

/** Where the template's changes are: on their way, saved, or not saved (with Retry). */
export type SaveStatus = "idle" | "saving" | "saved" | "failed";

export interface TemplateWorkspaceToolbarProps {
  /** Null while the template loads: the toolbar is quiet (history and zoom only) and the rest fades in. */
  template: Template | null;
  /** One of Curri's templates: the name is plain text and there is no Delete. */
  curri: boolean;
  /** The editing store document the history buttons follow. */
  historyId: string;
  saveStatus: SaveStatus;
  /** The first change's copy is on its way: Duplicate waits for it. */
  copying: boolean;
  /** Renames the template; resolves false when the name was not saved. */
  onRename: (name: string) => Promise<boolean>;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  /** Sends the changes that were not saved again. */
  onRetry: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const divider = <Box sx={{ width: "1px", alignSelf: "stretch", bgcolor: "divider", mx: 0.5 }} />;

/** The template canvas toolbar: the name, history, zoom, then the save status, Add to chat and the template's menu. */
export default function TemplateWorkspaceToolbar({
  template,
  curri,
  historyId,
  saveStatus,
  copying,
  onRename,
  onUndo,
  onRedo,
  onReset,
  onRetry,
  onDuplicate,
  onDelete,
}: TemplateWorkspaceToolbarProps) {
  const t = useTranslations("cv.templateWorkspaceToolbar");
  // A name that was not saved goes back to the saved one (the field shows what was typed until then).
  const [nameVersion, setNameVersion] = useState(0);
  const nameRef = useRef<HTMLDivElement>(null);
  const refocusName = useRef(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const resetRef = useRef<HTMLButtonElement>(null);
  const wasConfirmingReset = useRef(false);

  const zoom = useTemplatePreviewStore(selectZoom);
  const { zoomIn, zoomOut, resetZoom } = useTemplatePreviewStoreInstance().getState();

  const canUndo = useDocumentEditingStore(selectCanUndo(historyId));
  const canRedo = useDocumentEditingStore(selectCanRedo(historyId));
  const canReset = useDocumentEditingStore(selectCanReset(historyId));

  const handleUndo = useCallback(() => {
    if (canUndo) onUndo();
  }, [canUndo, onUndo]);
  const handleRedo = useCallback(() => {
    if (canRedo) onRedo();
  }, [canRedo, onRedo]);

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

  // After a rename that was not saved the field starts over; the focus stays on it.
  useEffect(() => {
    if (!refocusName.current) return;
    refocusName.current = false;
    nameRef.current?.querySelector<HTMLElement>('[role="button"]')?.focus();
  }, [nameVersion]);

  const saveName = (name: string) =>
    void onRename(name).then((saved) => {
      if (saved) return;
      refocusName.current = Boolean(nameRef.current?.contains(document.activeElement));
      setNameVersion((version) => version + 1);
    });

  return (
    <>
      <Box ref={nameRef} sx={template ? [{ minWidth: 0, maxWidth: "18rem" }, fadeIn] : { minWidth: 0, maxWidth: "18rem" }}>
        {!template ? null : curri ? (
          <Tooltip title={t("renameCurri")} describeChild>
            <Typography variant="body2" noWrap>
              {template.name}
            </Typography>
          </Tooltip>
        ) : (
          <InlineEditable key={nameVersion} value={template.name} label={t("nameLabel")} variant="body2" onSave={saveName} />
        )}
      </Box>

      {divider}

      <Tooltip title={t("undoTooltip")}>
        <span>
          <IconButton size="small" aria-label={t("undo")} onClick={handleUndo} disabled={!canUndo}>
            <UndoIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={t("redoTooltip")}>
        <span>
          <IconButton size="small" aria-label={t("redo")} onClick={handleRedo} disabled={!canRedo}>
            <RedoIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      {confirmingReset ? (
        <Box
          role="group"
          aria-label={t("resetAll")}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            setConfirmingReset(false);
          }}
          sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
        >
          <Typography variant="caption">{t("resetQuestion")}</Typography>
          <Button
            size="small"
            color="error"
            onClick={() => {
              onReset();
              setConfirmingReset(false);
            }}
          >
            {t("reset")}
          </Button>
          <Button size="small" color="inherit" autoFocus onClick={() => setConfirmingReset(false)}>
            {t("keep")}
          </Button>
        </Box>
      ) : (
        <Tooltip title={t("resetAll")}>
          <span>
            <IconButton
              ref={resetRef}
              size="small"
              aria-label={t("resetAll")}
              onClick={() => setConfirmingReset(true)}
              disabled={!canReset}
            >
              <RestartAltIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      )}

      {divider}

      <Tooltip title={t("zoomOut")}>
        <span>
          <IconButton size="small" aria-label={t("zoomOut")} onClick={zoomOut} disabled={zoom <= MIN_ZOOM}>
            <ZoomOutIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={t("fitToWidth")}>
        <Button
          size="small"
          color="inherit"
          onClick={resetZoom}
          aria-label={t("zoomLabel", { percent: Math.round(zoom * 100) })}
          sx={(theme) => ({ minWidth: 0, px: 0.75, fontFamily: theme.tokens.font.mono, typography: "caption" })}
        >
          {Math.round(zoom * 100)}%
        </Button>
      </Tooltip>
      <Tooltip title={t("zoomIn")}>
        <span>
          <IconButton size="small" aria-label={t("zoomIn")} onClick={zoomIn} disabled={zoom >= MAX_ZOOM}>
            <ZoomInIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>

      <Box sx={{ flex: 1 }} />

      <Typography
        role="status"
        variant="caption"
        sx={{
          color: "text.secondary",
          whiteSpace: "nowrap"
        }}>
        {saveStatus === "saving" && t("saving")}
        {saveStatus === "saved" && t("saved")}
        {saveStatus === "failed" && t("notSaved")}
      </Typography>
      {saveStatus === "failed" && (
        <Button size="small" color="inherit" onClick={onRetry}>
          {t("retry")}
        </Button>
      )}

      {template && (
        <Box sx={[{ display: "flex", alignItems: "center", gap: 0.75 }, fadeIn]}>
          <AddToChatButton item={templateChatItem(template)} label={template.name} />
          <EntityMenu
            entityName={t("entityName")}
            label={t("moreFor", { name: template.name })}
            actions={[{ label: t("duplicate"), onClick: onDuplicate, disabled: copying }]}
            onDelete={curri ? undefined : onDelete}
          />
        </Box>
      )}
    </>
  );
}
