"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import InputBase from "@mui/material/InputBase";
import type { TypographyProps } from "@mui/material/Typography";

export interface InlineAddProps {
  /** Accessible name, e.g. "New skill". */
  label: string;
  placeholder?: string;
  /** Called with the trimmed text when it is not empty: on Enter or when focus leaves. */
  onAdd: (value: string) => void;
  /** Called on Escape, and when focus leaves with nothing typed. */
  onCancel: () => void;
  maxLength?: number;
  variant?: TypographyProps["variant"];
  /** Shift+Enter adds a line; Enter still adds. */
  multiline?: boolean;
}

/**
 * The field that appears where a new highlight, skill or detail goes: it
 * takes focus, Enter or leaving it adds the text, Escape (or leaving it
 * empty) takes it away. Looks like InlineEditable while editing.
 */
export default function InlineAdd({
  label,
  placeholder,
  onAdd,
  onCancel,
  maxLength,
  variant = "body2",
  multiline = false,
}: InlineAddProps) {
  const [value, setValue] = useState("");
  // Enter or Escape already ended it, so the blur that follows does nothing.
  const endedRef = useRef(false);

  const finish = (add: boolean) => {
    if (endedRef.current) return;
    endedRef.current = true;
    const text = value.trim();
    if (add && text) onAdd(text);
    else onCancel();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const add = event.key === "Enter" && !(multiline && event.shiftKey);
    if (event.key !== "Escape" && !add) return;
    event.preventDefault();
    event.stopPropagation();
    finish(add);
  };

  return (
    <InputBase
      autoFocus
      fullWidth
      multiline={multiline}
      value={value}
      placeholder={placeholder}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => finish(true)}
      inputProps={{ "aria-label": label, maxLength }}
      sx={(theme) => ({
        typography: variant,
        color: "inherit",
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
