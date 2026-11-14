"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Alert, AlertTitle, Box, Grow, IconButton, SnackbarContent } from "@mui/material";
import type { AlertColor } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import { bottomNavHeight } from "@/styles/theme";
import { useTranslations } from "next-intl";

/** How long a toast without actions stays. */
export const TOAST_DURATION_MS = 6000;
/** How long a warning or an error without actions stays: longer, it may need reading twice. */
export const TOAST_PROBLEM_DURATION_MS = 10000;

/** A mouse event this soon after a touch is the browser's emulation of the tap: not a hover. */
const TOUCH_MOUSE_GRACE_MS = 1000;

/**
 * "page": a page's own notices, under dialogs, drawers and their backdrops
 * (a toast that stays never covers a dialog's buttons, and a dialog's focus
 * trap never leaves one out of reach). "top": over everything, for
 * `showSnackbar` messages, which dialogs send too.
 */
export type ToastLayer = "page" | "top";

const ToastViewportContext = createContext<Record<ToastLayer, HTMLElement | null>>({ page: null, top: null });

export interface ToastViewportProps {
  children: React.ReactNode;
  /** Below `md` dashboard pages have a bottom navigation bar: the toasts sit above it. */
  aboveBottomNav?: boolean;
}

const GAP_PX = 8;

/**
 * Where every `Toast` under it shows: one stack at the bottom center of the
 * screen, the newest at the bottom, in a "Notifications" landmark. The "top"
 * layer stacks above the "page" one. Clicks pass through the space between
 * toasts.
 */
export function ToastViewport({ children, aboveBottomNav = false }: ToastViewportProps) {
  const t = useTranslations("common");
  const [page, setPage] = useState<HTMLElement | null>(null);
  const [top, setTop] = useState<HTMLElement | null>(null);
  /** The page layer's height: the top layer sits above its toasts. */
  const [pageHeight, setPageHeight] = useState(0);

  useEffect(() => {
    if (!page || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setPageHeight(page.offsetHeight));
    observer.observe(page);
    return () => observer.disconnect();
  }, [page]);

  const bottom = { xs: aboveBottomNav ? bottomNavHeight + 16 : 16, md: 24 };
  const layerSx = {
    position: "fixed",
    left: "50%",
    transform: "translateX(-50%)",
    width: "min(480px, calc(100% - 32px))",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: `${GAP_PX}px`,
    pointerEvents: "none",
    "& > *": { pointerEvents: "auto" },
  } as const;
  const above = pageHeight > 0 ? pageHeight + GAP_PX : 0;

  return (
    <ToastViewportContext.Provider value={{ page, top }}>
      {children}
      {/* Not positioned: each layer keeps its own z-index. */}
      <Box component="section" aria-label={t("toast.notifications")}>
        <Box ref={setPage} sx={{ ...layerSx, bottom, zIndex: (theme) => theme.zIndex.drawer - 1 }} />
        <Box
          ref={setTop}
          sx={{
            ...layerSx,
            bottom: { xs: bottom.xs + above, md: bottom.md + above },
            zIndex: (theme) => theme.zIndex.snackbar,
          }}
        />
      </Box>
    </ToastViewportContext.Provider>
  );
}

/** True while the window is in front (focused and shown): a toast's time runs only then. */
function usePageActive(): boolean {
  const [active, setActive] = useState(
    () => typeof document === "undefined" || (document.visibilityState !== "hidden" && document.hasFocus())
  );
  useEffect(() => {
    const onFocus = () => setActive(document.visibilityState !== "hidden");
    const onBlur = () => setActive(false);
    const onVisibility = () => setActive(document.visibilityState !== "hidden" && document.hasFocus());
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  return active;
}

/** "timeout": it closed by itself; "close": its close button. */
export type ToastCloseReason = "timeout" | "close";

export interface ToastProps {
  /** Without one: the plain snackbar look (a message such as `Hidden "..."` with Undo). */
  severity?: AlertColor;
  title?: React.ReactNode;
  children: React.ReactNode;
  /** Buttons after the message; a close button always follows them. */
  action?: React.ReactNode;
  /** The owner removes the toast (it shows while it is rendered). */
  onClose: (reason: ToastCloseReason) => void;
  /**
   * Milliseconds before it closes by itself, paused while it is hovered or
   * focused and while the window is not in front; null keeps it until it is
   * closed. By default a toast with an `action` stays (its buttons must stay
   * reachable), a warning or an error stays `TOAST_PROBLEM_DURATION_MS`,
   * anything else `TOAST_DURATION_MS`. Remount it (a new `key`) to show it
   * again with a fresh time.
   */
  autoHideDuration?: number | null;
  /** "page" by default; see `ToastLayer`. */
  layer?: ToastLayer;
  sx?: SxProps<Theme>;
}

/**
 * A notice that floats over the page in the `ToastViewport` stack instead of
 * taking room in the layout. Declarative: it shows while it is rendered, so
 * its buttons always run the owner's current callbacks. An alert to screen
 * readers, like the inline `Alert` it replaces. Without a viewport above it
 * (a test, a page outside the app layout) it renders in place.
 */
export default function Toast({
  severity,
  title,
  children,
  action,
  onClose,
  autoHideDuration,
  layer = "page",
  sx,
}: ToastProps) {
  const t = useTranslations("common");
  const viewport = useContext(ToastViewportContext)[layer];
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const lastTouchRef = useRef(0);

  const duration =
    autoHideDuration !== undefined
      ? autoHideDuration
      : action
        ? null
        : severity === "warning" || severity === "error"
          ? TOAST_PROBLEM_DURATION_MS
          : TOAST_DURATION_MS;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const pageActive = usePageActive();
  const paused = hovered || focused || !pageActive;

  // A focused button that goes away (an action no longer offered) fires no blur in every browser:
  // checked again whenever the content changes. Focus it dropped to the page moves to the close button,
  // so a keyboard user stays on the toast.
  useEffect(() => {
    if (!focused || rootRef.current?.contains(document.activeElement)) return;
    const dropped = document.activeElement === null || document.activeElement === document.body;
    if (dropped && closeRef.current) closeRef.current.focus();
    else setFocused(false);
  }, [focused, action, children]);

  // A pause starts the time over: a toast read and left gets its full time again.
  useEffect(() => {
    if (duration === null || paused) return;
    const timer = setTimeout(() => onCloseRef.current("timeout"), duration);
    return () => clearTimeout(timer);
  }, [duration, paused]);

  const actions = (
    <>
      {action}
      <IconButton ref={closeRef} size="small" color="inherit" aria-label={t("toast.close")} title={t("toast.close")} onClick={() => onCloseRef.current("close")}>
        <CloseIcon fontSize="small" />
      </IconButton>
    </>
  );

  const toast = (
    <Grow in appear>
      <Box
        ref={rootRef}
        onTouchStart={() => {
          lastTouchRef.current = Date.now();
        }}
        // A tap's emulated mouseenter has no mouseleave until the next tap elsewhere: not a hover.
        onMouseEnter={() => setHovered(Date.now() - lastTouchRef.current > TOUCH_MOUSE_GRACE_MS)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event: React.FocusEvent<HTMLElement>) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        }}
        sx={[
          {
            // One width for the whole stack.
            width: "100%",
            borderRadius: (theme) => `${theme.tokens.radius.lg}px`,
            boxShadow: (theme) => theme.tokens.shadow.lg,
            // The theme gives text buttons the page's text colour: here they take the toast's.
            "& .MuiButton-root": { color: "inherit", fontWeight: 600, whiteSpace: "nowrap" },
            "& .MuiSnackbarContent-root": { flexWrap: "nowrap" },
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        {severity ? (
          <Alert
            variant="filled"
            severity={severity}
            action={actions}
            sx={{ alignItems: "flex-start", "& .MuiAlert-action": { alignItems: "center", gap: 0.5, pt: 0.25 } }}
          >
            {title && <AlertTitle>{title}</AlertTitle>}
            {children}
          </Alert>
        ) : (
          <SnackbarContent message={children} action={actions} />
        )}
      </Box>
    </Grow>
  );
  return viewport ? createPortal(toast, viewport) : toast;
}
