"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DeleteSweepOutlinedIcon from "@mui/icons-material/DeleteSweepOutlined";
import CheckIcon from "@mui/icons-material/Check";

export type LineAction = "rewrite" | "chat" | "bullet" | "delete" | "deleteEntry" | "done";

export interface LineToolbarProps {
  /** Where the edited line starts, in px from the canvas's top left. */
  top: number;
  left: number;
  /** A bullet (an item of a list) can be deleted and gets a new bullet after it. */
  isBullet: boolean;
  /** The line belongs to an entry that can be deleted as a whole (an experience, a degree). */
  canDeleteEntry: boolean;
  onAction: (action: LineAction) => void;
}

const BUTTONS: { action: LineAction; label: string; icon: ReactNode; bulletOnly?: boolean }[] = [
  { action: "rewrite", label: "Rewrite with Curri", icon: <AutoAwesomeIcon fontSize="inherit" /> },
  { action: "chat", label: "Add to chat", icon: <AddCommentOutlinedIcon fontSize="inherit" /> },
  { action: "bullet", label: "Add bullet", icon: <AddIcon fontSize="inherit" />, bulletOnly: true },
  { action: "delete", label: "Delete", icon: <DeleteOutlineIcon fontSize="inherit" />, bulletOnly: true },
];
const DONE = { action: "done" as const, label: "Done", icon: <CheckIcon fontSize="inherit" /> };

const buttonSx = { typography: "caption", fontWeight: 600, px: 1, py: 0.5, minWidth: 0, whiteSpace: "nowrap" };

/** Keeps the focus in the page, so the line stays in edit mode. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * The small bar over the CV line being edited. Its buttons keep the focus in
 * the page (mousedown is cancelled), so the line stays in edit mode. Tab from
 * the line reaches it; Escape closes it. Delete entry asks first, inline.
 */
export default function LineToolbar({ top, left, isBullet, canDeleteEntry, onAction }: LineToolbarProps) {
  const [confirming, setConfirming] = useState(false);
  const questionId = useId();
  const entryRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  // Keep or Escape on the confirm puts the focus back on Delete entry.
  useEffect(() => {
    if (!confirming && wasConfirming.current) entryRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (confirming) setConfirming(false);
    else onAction("done");
  };

  const actionButton = (button: { action: LineAction; label: string; icon: ReactNode }) => (
    <Button
      key={button.action}
      size="small"
      variant="text"
      color="inherit"
      startIcon={button.icon}
      onMouseDown={keepFocus}
      onClick={() => onAction(button.action)}
      sx={buttonSx}
    >
      {button.label}
    </Button>
  );

  return (
    <Box
      role="toolbar"
      aria-label="Line"
      onKeyDown={handleKeyDown}
      sx={(theme) => ({
        position: "absolute",
        top: Math.max(0, top),
        left: `max(${theme.spacing(0.5)}, ${left}px)`,
        // Opens over the line when there is room for it, under the line otherwise.
        transform: top > parseFloat(theme.spacing(6)) ? `translateY(calc(-100% - ${theme.spacing(0.75)}))` : "none",
        zIndex: theme.zIndex.speedDial,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 0.25,
        p: 0.375,
        maxWidth: `calc(100% - ${theme.spacing(1)})`,
        borderRadius: `${theme.tokens.radius.md}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        boxShadow: theme.tokens.shadow.lg,
      })}
    >
      {confirming ? (
        <Box role="group" aria-labelledby={questionId} sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
          <Box component="span" id={questionId} sx={{ px: 1, color: "text.secondary", typography: "caption" }}>
            Delete this entry?
          </Box>
          <Button
            size="small"
            variant="text"
            color="inherit"
            onMouseDown={keepFocus}
            onClick={() => onAction("deleteEntry")}
            sx={{ ...buttonSx, color: "error.text" }}
          >
            Delete
          </Button>
          <Button
            size="small"
            variant="text"
            color="inherit"
            autoFocus
            onClick={() => setConfirming(false)}
            sx={buttonSx}
          >
            Keep
          </Button>
        </Box>
      ) : (
        <>
          {BUTTONS.filter((button) => isBullet || !button.bulletOnly).map(actionButton)}
          {canDeleteEntry && (
            <Button
              ref={entryRef}
              size="small"
              variant="text"
              color="inherit"
              startIcon={<DeleteSweepOutlinedIcon fontSize="inherit" />}
              onMouseDown={keepFocus}
              onClick={() => setConfirming(true)}
              sx={buttonSx}
            >
              Delete entry
            </Button>
          )}
          {actionButton(DONE)}
        </>
      )}
    </Box>
  );
}
