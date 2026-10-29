"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";

export interface SuggestionProps {
  /** The current text, shown struck out. */
  before: ReactNode;
  /** Curri's suggested text, shown inserted. */
  after: ReactNode;
  /** One line on why, e.g. "Curri suggests leading with the result". */
  reason?: ReactNode;
  onAccept: () => void;
  onUndo: () => void;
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
export default function Suggestion({ before, after, reason, onAccept, onUndo }: SuggestionProps) {
  return (
    <Box>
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
        {reason && <span>{reason}</span>}
        <Button size="small" variant="outlined" color="inherit" onClick={onAccept}>
          Accept
        </Button>
        <Button size="small" variant="text" color="inherit" onClick={onUndo}>
          Undo
        </Button>
      </Box>
    </Box>
  );
}
