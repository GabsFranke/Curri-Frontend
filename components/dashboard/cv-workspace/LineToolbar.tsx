"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CheckIcon from "@mui/icons-material/Check";

export type LineAction = "rewrite" | "chat" | "bullet" | "delete" | "done";

export interface LineToolbarProps {
  /** Where the edited line starts, in px from the canvas's top left. */
  top: number;
  left: number;
  /** A bullet (an item of a list) can be deleted and gets a new bullet after it. */
  isBullet: boolean;
  onAction: (action: LineAction) => void;
}

const BUTTONS: { action: LineAction; label: string; icon: ReactNode; bulletOnly?: boolean }[] = [
  { action: "rewrite", label: "Rewrite with Curri", icon: <AutoAwesomeIcon fontSize="inherit" /> },
  { action: "chat", label: "Add to chat", icon: <AddCommentOutlinedIcon fontSize="inherit" /> },
  { action: "bullet", label: "Bullet", icon: <AddIcon fontSize="inherit" />, bulletOnly: true },
  { action: "delete", label: "Delete", icon: <DeleteOutlineIcon fontSize="inherit" />, bulletOnly: true },
  { action: "done", label: "Done", icon: <CheckIcon fontSize="inherit" /> },
];

/**
 * The small bar over the CV line being edited. Its buttons keep the focus in
 * the page (mousedown is cancelled), so the line stays in edit mode.
 */
export default function LineToolbar({ top, left, isBullet, onAction }: LineToolbarProps) {
  return (
    <Box
      role="toolbar"
      aria-label="Line"
      sx={(theme) => ({
        position: "absolute",
        top: Math.max(0, top),
        left: Math.max(4, left),
        transform: top > 48 ? "translateY(calc(-100% - 6px))" : "none",
        zIndex: theme.zIndex.speedDial,
        display: "flex",
        flexWrap: "wrap",
        gap: 0.25,
        p: 0.375,
        maxWidth: "calc(100% - 8px)",
        borderRadius: `${theme.tokens.radius.md}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        boxShadow: theme.tokens.shadow.lg,
      })}
    >
      {BUTTONS.filter((button) => isBullet || !button.bulletOnly).map((button) => (
        <Button
          key={button.action}
          size="small"
          variant="text"
          color="inherit"
          startIcon={button.icon}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onAction(button.action)}
          sx={{ typography: "caption", fontWeight: 600, px: 1, py: 0.5, minWidth: 0, whiteSpace: "nowrap" }}
        >
          {button.label}
        </Button>
      ))}
    </Box>
  );
}
