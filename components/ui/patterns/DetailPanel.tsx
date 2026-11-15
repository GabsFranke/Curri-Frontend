"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef } from "react";
import { Box, Drawer, IconButton, LinearProgress, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { useTranslations } from "next-intl";

/** How wide the panel is from the small breakpoint up (the whole width on a phone). */
export const DETAIL_PANEL_WIDTH = 640;

/** The panel's header, as tall as the top bar and the chat panel's header. */
export const DETAIL_PANEL_HEADER_HEIGHT = 56;

/** Side padding of the panel's rows and body. */
export const detailPanelGutterX = { xs: 2, sm: 3 } as const;

const ellipsisSx = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

export interface DetailPanelHeaderProps {
  /** The id of the title, for the panel's `labelledBy`. */
  titleId?: string;
  title: string;
  /** The muted line after the title (the company, for a job). */
  subtitle?: string;
  /** What shows before the title, usually a `CompanyTile`. */
  tile?: React.ReactNode;
  /** The accessible name of the Close button. */
  closeLabel: string;
  onClose: () => void;
}

/**
 * The panel's 56px header: an optional tile, the title, a muted line and
 * Close. A long title or line is cut with an ellipsis and shows in full as a
 * tooltip.
 */
export function DetailPanelHeader({ titleId, title, subtitle, tile, closeLabel, onClose }: DetailPanelHeaderProps) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        height: DETAIL_PANEL_HEADER_HEIGHT,
        flexShrink: 0,
        pl: 2,
        pr: 1,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      {tile}
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: 0.75 }}>
        <Typography
          id={titleId}
          component="h2"
          variant="body1"
          title={title}
          sx={{ ...ellipsisSx, fontWeight: 600, flexShrink: 0, maxWidth: "70%" }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography
            variant="body2"
            title={subtitle}
            sx={[{
              color: "text.secondary"
            }, ...(Array.isArray(ellipsisSx) ? ellipsisSx : [ellipsisSx])]}>
            {subtitle}
          </Typography>
        )}
      </Box>
      <IconButton onClick={onClose} aria-label={closeLabel} size="small" sx={{ color: "text.secondary" }}>
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}

export interface DetailSectionProps {
  /** The section's heading (an h3). */
  title: React.ReactNode;
  /** The id of the heading; one is made when left out. */
  titleId?: string;
  /** Shown at the right of the heading, such as a notice or Edit buttons. */
  aside?: React.ReactNode;
  /** The heading element, for moving focus to it (with `headingTabIndex`). */
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** Set to -1 to let the page move focus to the heading, which then shows a focus ring. */
  headingTabIndex?: number;
  children: React.ReactNode;
}

/** A section of the panel's body: its heading, with an optional aside at the right, over its content. */
export function DetailSection({ title, titleId, aside, headingRef, headingTabIndex, children }: DetailSectionProps) {
  const generatedId = useId();
  const headingId = titleId ?? generatedId;
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography
          ref={headingRef}
          id={headingId}
          tabIndex={headingTabIndex}
          component="h3"
          variant="subtitle1"
          sx={{ fontWeight: 600, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" } }}
        >
          {title}
        </Typography>
        {aside}
      </Box>
      {children}
    </Box>
  );
}

export interface DetailPanelProps {
  open: boolean;
  onClose: () => void;
  /** The id of the header's title, which names the panel. */
  labelledBy?: string;
  /** The panel's name while there is no title (loading, missing); used when `labelledBy` is not set. */
  label?: string;
  /** The panel's `DetailPanelHeader`. */
  header: React.ReactNode;
  /** A row between the header and the actions (the Jobs stack bar). */
  beforeActions?: React.ReactNode;
  /** The item's actions, in a row under the header that never scrolls away. */
  actions?: React.ReactNode;
  /** A progress line under those rows, while more of the item loads. */
  loading?: boolean;
  /** The accessible name of that progress line. */
  loadingLabel?: string;
  /** When it changes (another item shows), the body goes back to its top before the next paint. */
  contentKey?: string | null;
  /** A fixed row at the foot, for a form's Cancel and Save. */
  footer?: React.ReactNode;
  /** Leaves focus where it is when the panel closes (the page puts it somewhere itself). */
  disableRestoreFocus?: boolean;
  /** The body: the item's sections, which scroll. */
  children: React.ReactNode;
}

/**
 * A panel on the right for one item, over the dimmed page (640px, the whole
 * width on a phone). The header, an optional row before the actions, the
 * actions, a loading line and the footer are fixed rows; only the body
 * scrolls. Close, Escape or a click on the dimmed page calls `onClose`. The
 * body is a focusable region that takes focus when the panel opens, so the
 * keyboard scrolls it, and it goes back to its top when `contentKey` changes.
 */
export default function DetailPanel({
  open,
  onClose,
  labelledBy,
  label,
  header,
  beforeActions,
  actions,
  loading = false,
  loadingLabel,
  contentKey,
  footer,
  disableRestoreFocus,
  children,
}: DetailPanelProps) {
  const t = useTranslations("common");
  const bodyRef = useRef<HTMLDivElement | null>(null);
  /**
   * The body takes focus when the panel opens, before the drawer's focus trap
   * would put it on the paper (which does not scroll), so PageDown, the arrow
   * keys and Space scroll the details.
   */
  const bodyCallbackRef = useCallback((node: HTMLDivElement | null) => {
    bodyRef.current = node;
    if (node && !node.contains(document.activeElement)) node.focus({ preventScroll: true });
  }, []);
  // Reopened while it still slid out, the body stays mounted (no new ref call), and focus is wherever
  // the last close left it (the paper, the Close button): the body takes it, as on a first open.
  const openRef = useRef(open);
  useEffect(() => {
    const opened = open && !openRef.current;
    openRef.current = open;
    if (opened) bodyRef.current?.focus({ preventScroll: true });
  }, [open]);

  // Another item starts at its top, from its first frame.
  useLayoutEffect(() => {
    if (contentKey && bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [contentKey]);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      disableRestoreFocus={disableRestoreFocus}
      slotProps={{
        paper: {
          role: "dialog",
          "aria-labelledby": labelledBy,
          "aria-label": labelledBy ? undefined : label,
          sx: (theme) => ({
            display: "flex",
            flexDirection: "column",
            width: { xs: "100%", sm: DETAIL_PANEL_WIDTH },
            maxWidth: "100%",
            bgcolor: "background.paper",
            backgroundImage: "none",
            borderLeft: 1,
            borderColor: "divider",
            borderRadius: 0,
            boxShadow: theme.tokens.shadow.lg,
          }),
        },
      }}
    >
      {header}
      {beforeActions && <Box sx={{ flexShrink: 0 }}>{beforeActions}</Box>}
      {actions && (
        <Box
          sx={{
            flexShrink: 0,
            px: detailPanelGutterX,
            py: 1.25,
            borderBottom: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          {actions}
        </Box>
      )}
      {loading && <LinearProgress aria-label={loadingLabel ?? t("ui.detailPanel.loading")} sx={{ flexShrink: 0 }} />}
      <Box
        ref={bodyCallbackRef}
        tabIndex={0}
        role="region"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : label}
        sx={[
          {
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            px: detailPanelGutterX,
            pt: 2.5,
            pb: 4,
            display: "flex",
            flexDirection: "column",
            gap: 3,
            // Keyboard focus shows as a ring inside the body: no sticky row sits in it to break the outline.
            "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
          },
          thinScrollbarSx,
        ]}
      >
        {children}
      </Box>
      {footer && (
        <Box
          sx={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 1,
            flexShrink: 0,
            px: detailPanelGutterX,
            py: 1.5,
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          {footer}
        </Box>
      )}
    </Drawer>
  );
}
