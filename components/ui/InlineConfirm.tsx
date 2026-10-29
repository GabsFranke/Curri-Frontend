"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import Box from "@mui/material/Box";

const FIELD = "input:not([disabled]), textarea:not([disabled]), select:not([disabled])";
const ACTION = "button:not([disabled]), a[href]";

export interface InlineConfirmProps {
  /** The question it asks, as its accessible name: "Cancel subscription?". */
  label: string;
  /** What will happen. Changes to it are announced politely, e.g. an error or the result. */
  children: ReactNode;
  /** The action, then the way out. */
  actions: ReactNode;
  /** Closes it: the way out, also called on Escape. */
  onClose: () => void;
  /** The control that opened it. Focus goes back to it once the confirm closes, even when it was re-mounted meanwhile. */
  returnFocusRef: RefObject<HTMLElement | null>;
  /** A destructive action gets the error tint. */
  tone?: "default" | "error";
}

/**
 * A confirmation in place of a dialog: what will happen, then the action and
 * the way out. Opening it focuses its first field, or its first action;
 * Escape closes it; closing it puts focus back on the control that opened it.
 */
export default function InlineConfirm({ label, children, actions, onClose, returnFocusRef, tone = "default" }: InlineConfirmProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    (root.querySelector<HTMLElement>(FIELD) ?? root.querySelector<HTMLElement>(ACTION) ?? root).focus();
    return () => {
      // Back to the opener only when focus was in the confirm, which is gone now; never away from somewhere else.
      const active = document.activeElement;
      // The ref's value now, on purpose: a trigger hidden while the confirm was open is a new node by this point.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      if (!active || active === document.body || root.contains(active)) returnFocusRef.current?.focus();
    };
  }, [returnFocusRef]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    onClose();
  };

  return (
    <Box
      ref={rootRef}
      role="group"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        p: 2,
        minWidth: 0,
        borderRadius: `${theme.tokens.radius.md}px`,
        border: 1,
        borderColor: tone === "error" ? theme.palette.error.line : "divider",
        bgcolor: tone === "error" ? theme.palette.error.soft : "background.default",
      })}
    >
      <Box aria-live="polite" sx={{ display: "flex", flexDirection: "column", gap: 1.5, minWidth: 0 }}>
        {children}
      </Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>{actions}</Box>
    </Box>
  );
}
