"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import InputBase from "@mui/material/InputBase";
import type { TypographyProps } from "@mui/material/Typography";

export interface InlineEditableProps {
  value: string;
  /** Called with the new text when it changed: on Enter or when focus leaves. */
  onSave: (value: string) => void;
  /** Accessible name, e.g. "CV name". */
  label: string;
  /** Shown when the value is empty. */
  placeholder?: string;
  /** Shift+Enter adds a line; Enter still saves. */
  multiline?: boolean;
  /** Typography of the text and the input, so editing keeps the same look. */
  variant?: TypographyProps["variant"];
  disabled?: boolean;
}

/**
 * Text edited in place: click it (or press Enter on it) to edit, Enter or
 * leaving the field saves, Escape puts the old text back. No Edit button and
 * no dialog.
 */
export default function InlineEditable({
  value,
  onSave,
  label,
  placeholder,
  multiline = false,
  variant = "body1",
  disabled = false,
}: InlineEditableProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  // Set when Enter or Escape already ended the edit, so the blur that follows does nothing.
  const endedRef = useRef(false);

  const start = () => {
    if (disabled) return;
    endedRef.current = false;
    setDraft(value);
    setEditing(true);
  };

  const finish = (save: boolean) => {
    if (endedRef.current) return;
    endedRef.current = true;
    setEditing(false);
    if (save && draft !== value) onSave(draft);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    } else if (event.key === "Enter" && !(multiline && event.shiftKey)) {
      event.preventDefault();
      finish(true);
    }
  };

  if (editing) {
    return (
      <InputBase
        autoFocus
        fullWidth
        multiline={multiline}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => finish(true)}
        placeholder={placeholder}
        inputProps={{ "aria-label": label }}
        sx={(theme) => ({
          typography: variant,
          color: "inherit",
          p: 0,
          px: 0.5,
          mx: -0.5,
          borderRadius: `${theme.tokens.radius.sm / 2}px`,
          bgcolor: "background.paper",
          boxShadow: `0 0 0 2px ${theme.palette.primary.main}`,
          "& .MuiInputBase-input": { p: 0, font: "inherit", letterSpacing: "inherit" },
        })}
      />
    );
  }

  return (
    <Box
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={`${label}: ${value || placeholder || "empty"}. Click to edit`}
      aria-disabled={disabled || undefined}
      onClick={start}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          start();
        }
      }}
      sx={(theme) => ({
        typography: variant,
        px: 0.5,
        mx: -0.5,
        borderRadius: `${theme.tokens.radius.sm / 2}px`,
        cursor: disabled ? "default" : "text",
        whiteSpace: multiline ? "pre-wrap" : undefined,
        color: value ? "inherit" : "text.secondary",
        transition: `box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": disabled ? undefined : { boxShadow: `0 0 0 2px ${theme.palette.divider}` },
        "&:focus-visible": { outline: "none", boxShadow: `0 0 0 2px ${theme.palette.primary.main}` },
      })}
    >
      {value || placeholder}
    </Box>
  );
}
