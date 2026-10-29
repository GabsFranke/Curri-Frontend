"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import InputBase from "@mui/material/InputBase";

export interface InlineDateProps {
  /** The stored date, `YYYY-MM-DD` (or empty). */
  value: string;
  /** The date as shown, e.g. "Aug 2023" or "Present". */
  display: string;
  /** Called with `YYYY-MM-DD`, or null when cleared. */
  onSave: (value: string | null) => void;
  label: string;
  disabled?: boolean;
}

/**
 * A date edited in place, like InlineEditable: click it (or press Enter on
 * it) for a date field, Enter or leaving it saves, Escape puts it back.
 */
export default function InlineDate({ value, display, onSave, label, disabled = false }: InlineDateProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const endedRef = useRef(false);
  const refocusRef = useRef(false);
  const displayRef = useRef<HTMLSpanElement>(null);
  const stored = value.slice(0, 10);

  useEffect(() => {
    if (editing || !refocusRef.current) return;
    refocusRef.current = false;
    displayRef.current?.focus();
  }, [editing]);

  const start = () => {
    if (disabled) return;
    endedRef.current = false;
    setDraft(stored);
    setEditing(true);
  };

  const finish = (save: boolean) => {
    if (endedRef.current) return;
    endedRef.current = true;
    setEditing(false);
    if (save && draft !== stored) onSave(draft || null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    refocusRef.current = true;
    finish(event.key === "Enter");
  };

  if (editing) {
    return (
      <InputBase
        autoFocus
        type="date"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => finish(true)}
        inputProps={{ "aria-label": label }}
        sx={(theme) => ({
          typography: "inherit",
          color: "inherit",
          px: 0.5,
          borderRadius: `${theme.tokens.radius.sm / 2}px`,
          bgcolor: "background.paper",
          boxShadow: `0 0 0 2px ${theme.palette.primary.main}`,
          "& .MuiInputBase-input": { p: 0, font: "inherit", height: "auto" },
        })}
      />
    );
  }

  return (
    <Box
      component="span"
      ref={displayRef}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={`${label}: ${display || "empty"}. Click to edit`}
      aria-disabled={disabled || undefined}
      onClick={start}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          start();
        }
      }}
      sx={(theme) => ({
        px: 0.5,
        mx: -0.5,
        borderRadius: `${theme.tokens.radius.sm / 2}px`,
        cursor: disabled ? "default" : "text",
        color: display ? "inherit" : "text.secondary",
        transition: `box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": disabled ? undefined : { boxShadow: `0 0 0 2px ${theme.palette.divider}` },
        "&:focus-visible": { outline: "none", boxShadow: `0 0 0 2px ${theme.palette.primary.main}` },
      })}
    >
      {display || label}
    </Box>
  );
}
