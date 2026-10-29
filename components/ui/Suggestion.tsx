"use client";

import { useId, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";

export interface SuggestionProps {
  /** The current text, shown struck out. */
  before: ReactNode;
  /** Curri's suggested text, shown inserted. */
  after: ReactNode;
  /** One line on why, e.g. "Curri suggests leading with the result". */
  reason?: ReactNode;
  onAccept: () => void;
  onUndo: () => void;
  /** When set, Undo is disabled and this says why (its tooltip). */
  undoDisabledReason?: string;
}

// Read by screen readers, which do not announce del and ins on their own.
const visuallyHidden = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

/** A change Curri suggests, as a tracked change: old text struck out, new text inserted, Accept or Undo. */
export default function Suggestion({ before, after, reason, onAccept, onUndo, undoDisabledReason }: SuggestionProps) {
  // Accept and Undo are described by the reason, so each pair can be told apart in a list.
  const reasonId = useId();
  const describedBy = reason ? reasonId : undefined;
  const undo = (
    <Button
      size="small"
      variant="text"
      color="inherit"
      onClick={onUndo}
      disabled={!!undoDisabledReason}
      aria-describedby={describedBy}
    >
      Undo
    </Button>
  );
  return (
    // Relative, so the absolutely positioned screen reader text stays inside this box
    // instead of stretching whichever scroller is the nearest positioned ancestor.
    <Box sx={{ position: "relative" }}>
      <Box
        sx={(theme) => ({
          typography: "body2",
          "& del": { color: theme.palette.error.text, textDecoration: "line-through" },
          "& ins": {
            textDecoration: "none",
            bgcolor: theme.palette.primary.soft,
            boxShadow: `inset 0 -1px 0 ${theme.palette.primary.line}`,
            borderRadius: `${theme.tokens.radius.sm / 2}px`,
          },
        })}
      >
        <del>
          <Box component="span" sx={visuallyHidden}>
            Current text:{" "}
          </Box>
          {before}
        </del>{" "}
        <ins>
          <Box component="span" sx={visuallyHidden}>
            Suggested:{" "}
          </Box>
          {after}
        </ins>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap", mt: 0.75, color: "text.secondary", typography: "caption" }}>
        {reason && <span id={reasonId}>{reason}</span>}
        <Button size="small" variant="outlined" color="inherit" onClick={onAccept} aria-describedby={describedBy}>
          Accept
        </Button>
        {undoDisabledReason ? (
          <Tooltip title={undoDisabledReason}>
            <span>{undo}</span>
          </Tooltip>
        ) : (
          undo
        )}
      </Box>
    </Box>
  );
}
