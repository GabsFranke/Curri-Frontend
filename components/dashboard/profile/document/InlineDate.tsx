"use client";

import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputBase from "@mui/material/InputBase";

export interface InlineDateProps {
  /** The stored date, `YYYY-MM-DD` (or empty). */
  value: string;
  /** The date as shown, e.g. "Aug 2023" or "Present". */
  display: string;
  /**
   * Called with a complete `YYYY-MM-DD`, or null from Clear. When it returns
   * a promise that resolves to false, the save failed and the field opens
   * again with that date.
   */
  onSave: (value: string | null) => void | Promise<unknown>;
  label: string;
  /** An optional date: editing it offers Clear. */
  clearable?: boolean;
  /** Turning disabled while it is open ends the edit without saving. */
  disabled?: boolean;
}

const COMPLETE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A date edited in place, like InlineEditable: click it (or press Enter on
 * it) for a date field, Enter or leaving it saves a complete date, Escape
 * puts it back. A date left incomplete (a part cleared) is not saved; an
 * optional date is emptied with Clear.
 */
export default function InlineDate({ value, display, onSave, label, clearable = false, disabled = false }: InlineDateProps) {
  const t = useTranslations("app.profile.inline");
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

  useEffect(() => {
    if (!disabled || !editing) return;
    endedRef.current = true;
    setEditing(false);
  }, [disabled, editing]);

  const start = () => {
    if (disabled) return;
    endedRef.current = false;
    setDraft(stored);
    setEditing(true);
  };

  const end = (next: string | null) => {
    if (endedRef.current) return;
    endedRef.current = true;
    setEditing(false);
    if (next === stored) return;
    const result = onSave(next);
    if (result instanceof Promise) {
      void result.then((ok) => {
        if (ok !== false) return;
        endedRef.current = false;
        setDraft(next ?? "");
        setEditing(true);
      });
    }
  };

  // Only a complete date is saved: a date input reads as empty while any part of it is cleared.
  const finish = (save: boolean) => (save && COMPLETE.test(draft) ? end(draft) : end(stored));

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    refocusRef.current = true;
    finish(event.key === "Enter");
  };

  if (editing) {
    return (
      <Box
        component="span"
        // Moving to Clear stays in the edit; leaving both saves.
        onBlur={(event: FocusEvent<HTMLSpanElement>) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) finish(true);
        }}
        sx={{ display: "inline-flex", alignItems: "baseline", gap: 0.5 }}
      >
        <InputBase
          autoFocus
          type="date"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          inputProps={{ "aria-label": label }}
          sx={(theme) => ({
            typography: "inherit",
            color: "inherit",
            px: 0.5,
            borderRadius: `${theme.tokens.radius.sm}px`,
            bgcolor: "background.paper",
            boxShadow: `0 0 0 2px ${theme.palette.primary.main}`,
            "& .MuiInputBase-input": { p: 0, font: "inherit", height: "auto" },
          })}
        />
        {clearable && stored && (
          <Button
            size="small"
            variant="text"
            color="inherit"
            aria-label={t("clearLabel", { label })}
            // Keeps focus in the date while pressed, so the click is not lost to its blur.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              refocusRef.current = true;
              end(null);
            }}
            sx={{ minWidth: 0, py: 0, color: "text.secondary" }}
          >
            {t("clear")}
          </Button>
        )}
      </Box>
    );
  }

  return (
    <Box
      component="span"
      ref={displayRef}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={display ? t("dateLabel", { label, value: display }) : t("dateLabelEmpty", { label })}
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
        borderRadius: `${theme.tokens.radius.sm}px`,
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
