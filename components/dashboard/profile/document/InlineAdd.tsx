"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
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
  /** The text it opens with: one the server rejected, to fix and add again. */
  initialValue?: string;
  /** The add button that opened it: focus goes back there after Enter or Escape. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** While disabled (Curri's suggestion arrived), the typed text shows as not saved; it is editable again once enabled. */
  disabled?: boolean;
  maxLength?: number;
  variant?: TypographyProps["variant"];
  /** Shift+Enter adds a line; Enter still adds. */
  multiline?: boolean;
}

/**
 * The field that appears where a new highlight, skill or fact goes: it
 * takes focus, Enter or leaving it adds the text, Escape (or leaving it
 * empty) takes it away. Looks like InlineEditable while editing.
 */
export default function InlineAdd({
  label,
  placeholder,
  onAdd,
  onCancel,
  initialValue = "",
  returnFocusRef,
  disabled = false,
  maxLength,
  variant = "body2",
  multiline = false,
}: InlineAddProps) {
  const t = useTranslations("app.profile.inline");
  const [value, setValue] = useState(initialValue);
  // Enter or Escape already ended it, so the blur that follows does nothing.
  const endedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  // Gone after Enter or Escape (focus was in it, so it is nowhere now): back to the add button.
  // After a click elsewhere focus is already there and stays.
  useEffect(() => {
    const input = inputRef.current;
    return () => {
      const active = document.activeElement;
      // The ref's value now, on purpose: the add button shows again as a new node by this point.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      if (!active || active === document.body || active === input) returnFocusRef?.current?.focus();
    };
  }, [returnFocusRef]);

  const finish = (add: boolean) => {
    if (endedRef.current || disabled) return;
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

  if (disabled) {
    return value.trim() ? (
      <Box component="span" sx={{ display: "block", typography: "caption", color: "text.secondary", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {t("notSaved", { value })}
      </Box>
    ) : null;
  }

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
      inputRef={inputRef}
      inputProps={{ "aria-label": label, maxLength }}
      sx={(theme) => ({
        typography: variant,
        color: "inherit",
        px: 0.5,
        mx: -0.5,
        borderRadius: `${theme.tokens.radius.sm}px`,
        bgcolor: "background.paper",
        boxShadow: `0 0 0 2px ${theme.palette.primary.main}`,
        "& .MuiInputBase-input": { p: 0, font: "inherit", letterSpacing: "inherit" },
      })}
    />
  );
}
