"use client";

import React, { useCallback, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Box, ButtonBase, IconButton } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";

const focusRingSx = {
  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 1 },
} as const;

const ellipsisSx = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

/** Marks the remove buttons, so focus can move to a neighbour after a removal. */
export const REMOVE_BUTTON_ATTR = "data-filter-remove";

export interface FilterPillProps {
  label: string;
  /** Receives the click on "Remove <label>" (see `useFocusAfterRemove`). */
  onRemove: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** Accessible name of the remove button; "Remove <label>" by default. */
  removeLabel?: string;
  /** Makes the label a button (e.g. open the filter's category). */
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** Accessible name of the label button, when the visible label is not enough. */
  buttonLabel?: string;
  /** The label button opens a popup: its state (`aria-haspopup` and `aria-expanded`). */
  expanded?: boolean;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * An active filter: a rounded pill with its label and its own "Remove
 * <label>" button, so both are separate keyboard and screen reader controls.
 */
export default function FilterPill({
  label,
  onRemove,
  removeLabel,
  onClick,
  buttonLabel,
  expanded,
  disabled = false,
  sx,
}: FilterPillProps) {
  const t = useTranslations("jobsForYou");
  return (
    <Box
      component="span"
      sx={[
        (theme) => ({
          display: "inline-flex",
          alignItems: "center",
          maxWidth: "100%",
          minWidth: 0,
          pl: 1.25,
          pr: 0.25,
          py: 0.25,
          borderRadius: `${theme.tokens.radius.pill}px`,
          border: 1,
          borderColor: theme.palette.primary.line,
          bgcolor: theme.palette.primary.soft,
          color: "primary.text",
          typography: "body2",
          fontWeight: 500,
          opacity: disabled ? 0.6 : 1,
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {onClick ? (
        <ButtonBase
          onClick={onClick}
          disabled={disabled}
          aria-label={buttonLabel}
          aria-haspopup={expanded === undefined ? undefined : "dialog"}
          aria-expanded={expanded}
          sx={{ font: "inherit", color: "inherit", borderRadius: 999, minWidth: 0, ...focusRingSx }}
        >
          <Box component="span" sx={ellipsisSx}>
            {label}
          </Box>
        </ButtonBase>
      ) : (
        <Box component="span" sx={ellipsisSx}>
          {label}
        </Box>
      )}
      <IconButton
        size="small"
        onClick={onRemove}
        disabled={disabled}
        aria-label={removeLabel ?? t("filterPill.remove", { label })}
        {...{ [REMOVE_BUTTON_ATTR]: "" }}
        sx={{ ml: 0.25, p: 0.25, color: "inherit", flexShrink: 0 }}
      >
        <CloseIcon sx={(theme) => ({ fontSize: theme.typography.body2.fontSize })} />
      </IconButton>
    </Box>
  );
}

/**
 * Keeps keyboard focus when a remove or clear control disappears. Call the
 * returned function with the clicked element before the change; once
 * `changeKey` changes (the values were re-rendered), focus moves to the next
 * remove button of the same list, else the previous one, else `fallback()`.
 * Works when the change lands later too (e.g. after a URL update).
 */
export function useFocusAfterRemove(changeKey: string, fallback: () => HTMLElement | null | undefined) {
  const pendingRef = useRef<{ list: HTMLElement | null; index: number } | null>(null);
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;

  useEffect(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    const buttons =
      pending.list && pending.list.isConnected
        ? Array.from(pending.list.querySelectorAll<HTMLElement>(`[${REMOVE_BUTTON_ATTR}]`))
        : [];
    const target = buttons[pending.index] ?? buttons[pending.index - 1] ?? fallbackRef.current();
    target?.focus();
  }, [changeKey]);

  return useCallback((clicked: HTMLElement) => {
    const list = clicked.closest("ul");
    const buttons = list ? Array.from(list.querySelectorAll<HTMLElement>(`[${REMOVE_BUTTON_ATTR}]`)) : [];
    pendingRef.current = { list, index: Math.max(0, buttons.indexOf(clicked)) };
  }, []);
}

/** Small count badge (filter counts in the Filters button and the dialog's nav). */
export function CountBadge({ count, strong = false }: { count: number; strong?: boolean }) {
  return (
    <Box
      component="span"
      sx={(theme) => ({
        minWidth: 20,
        height: 20,
        px: 0.75,
        borderRadius: `${theme.tokens.radius.pill}px`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        typography: "caption",
        fontFamily: theme.tokens.font.mono,
        fontWeight: 600,
        lineHeight: 1,
        bgcolor: strong ? "primary.main" : theme.palette.primary.soft,
        color: strong ? "primary.contrastText" : "primary.text",
      })}
    >
      {count}
    </Box>
  );
}
