"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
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
 * no dialog. After Enter or Escape focus goes back to the text. The saved
 * text shows until the parent passes a new `value`, so it does not flick back
 * while the parent saves.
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
  // The text last saved and the value it replaced: shown until the value prop changes.
  const [saved, setSaved] = useState<{ text: string; over: string } | null>(null);
  const shown = saved && saved.over === value ? saved.text : value;
  // Set when Enter or Escape already ended the edit, so the blur that follows does nothing.
  const endedRef = useRef(false);
  // Set when Enter or Escape ended the edit, so focus goes back to the text (not after a click elsewhere).
  const refocusRef = useRef(false);
  const displayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editing || !refocusRef.current) return;
    refocusRef.current = false;
    displayRef.current?.focus();
  }, [editing]);

  const start = () => {
    if (disabled) return;
    endedRef.current = false;
    setDraft(shown);
    setEditing(true);
  };

  const finish = (save: boolean) => {
    if (endedRef.current) return;
    endedRef.current = true;
    setEditing(false);
    if (save && draft !== shown) {
      setSaved({ text: draft, over: value });
      onSave(draft);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // Enter or Escape while an IME is composing belongs to the IME.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const save = event.key === "Enter" && !(multiline && event.shiftKey);
    if (event.key !== "Escape" && !save) return;
    event.preventDefault();
    // A dialog or drawer around the field must not close on these keys (MUI's Modal ignores defaultPrevented).
    event.stopPropagation();
    refocusRef.current = true;
    finish(save);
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
      ref={displayRef}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={`${label}: ${shown || placeholder || "empty"}. Click to edit`}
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
        // Empty with no placeholder, it keeps one line's height so it can still be clicked.
        minHeight: "1lh",
        whiteSpace: multiline ? "pre-wrap" : undefined,
        color: shown ? "inherit" : "text.secondary",
        transition: `box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": disabled ? undefined : { boxShadow: `0 0 0 2px ${theme.palette.divider}` },
        "&:focus-visible": { outline: "none", boxShadow: `0 0 0 2px ${theme.palette.primary.main}` },
      })}
    >
      {shown || placeholder}
    </Box>
  );
}
