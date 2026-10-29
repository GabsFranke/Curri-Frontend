"use client";

import React, { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import { CalendarTodayOutlined as FlagIcon } from "@mui/icons-material";
import { addDays, format } from "date-fns";
import type { Application, UpdateApplicationRequest } from "@/lib/api/applications";
import { ApplicationStatuses, type ApplicationStatus } from "../../cv-management/types";
import { CountBadge } from "../../views/jobs-for-you/components/FilterPill";
import { useSnackbar } from "@/hooks/useSnackbar";
import { calendarDay } from "../applicationDates";
import { attentionText, needsAttention, type AttentionItem, type AttentionReason } from "./needsAttention";

/** Items shown before "Show all". */
const SHOWN = 5;

/** The narrowest a row's text gets beside its actions (it truncates); narrower, the actions go under it. */
export const ROW_TEXT_MIN_WIDTH = 120;

/** The top of the Applications page's two panels: outlined, on the paper. */
export const panelSx = (theme: Theme) => ({
  minWidth: 0,
  px: 2,
  py: 1.75,
  border: 1,
  borderColor: "divider",
  borderRadius: `${theme.tokens.radius.lg}px`,
  bgcolor: "background.paper",
});

/** A flag's colour: a late follow-up in the error colour, one due today in the warning colour, no reply muted. */
const FLAG_COLORS: Record<AttentionReason, string> = {
  "follow-up-late": "error.text",
  "follow-up-today": "warning.text",
  "no-reply": "text.secondary",
};

interface ItemActions {
  /** A follow-up date was asked for (null clears it); resolves once saved or failed. */
  onFollowUp: (application: Application, day: string | null) => Promise<void>;
  onMove: (id: string, status: ApplicationStatus) => void;
  /** Opens the application; `opener` is the item's Open button, where focus goes back. */
  onOpen: (id: string, opener: HTMLElement) => void;
}

function AttentionRow({
  item,
  today,
  onFollowUp,
  onMove,
  onOpen,
  onDone,
}: { item: AttentionItem; today: Date; onDone: () => void } & ItemActions) {
  const textId = useId();
  const [saving, setSaving] = useState(false);
  const { application, reason } = item;

  const followUp = async (day: string | null) => {
    onDone();
    setSaving(true);
    await onFollowUp(application, day);
    setSaving(false);
  };

  /** An action that changes the application (and waits while its follow-up saves); Open, outlined, opens it. */
  const action = (label: string, onClick: (event: React.MouseEvent<HTMLElement>) => void, changes = false) => (
    <Button
      size="small"
      variant={changes ? "text" : "outlined"}
      color="inherit"
      onClick={onClick}
      disabled={changes && saving}
      aria-describedby={textId}
      sx={{ whiteSpace: "nowrap", minWidth: 0, px: 1.25, height: 30, fontWeight: 600, ...(changes ? {} : { borderColor: "divider" }) }}
    >
      {label}
    </Button>
  );

  return (
    <Box
      component="li"
      sx={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        columnGap: 1.25,
        rowGap: 0.75,
        py: 1.25,
        borderTop: 1,
        borderColor: "divider",
        "&:first-of-type": { borderTop: 0, pt: 0.5 },
      }}
    >
      {/* The text gives way to the actions on its line: each of its lines ends in an ellipsis. */}
      <Box id={textId} sx={{ flex: `1 1 ${ROW_TEXT_MIN_WIDTH}px`, minWidth: 0 }}>
        <Typography variant="body2" noWrap>
          <Box component="span" sx={{ fontWeight: 600 }}>
            {application.company_name}
          </Box>
          {application.job_title && (
            <Box component="span" sx={{ color: "text.secondary" }}>{` · ${application.job_title}`}</Box>
          )}
        </Typography>
        <Typography
          variant="caption"
          component="div"
          noWrap
          sx={(theme) => ({
            mt: 0.25,
            color: FLAG_COLORS[reason],
            "& .MuiSvgIcon-root": { fontSize: theme.typography.body2.fontSize, verticalAlign: "middle", mr: 0.625 },
          })}
        >
          <FlagIcon aria-hidden />
          {attentionText(item)}
        </Typography>
      </Box>
      {/* Its buttons wrap only on a line of their own too narrow for them (a phone). */}
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", ml: "auto", gap: 0.5 }}>
        {reason === "no-reply" ? (
          <>
            {action("Mark rejected", () => {
              onDone();
              onMove(application.id, ApplicationStatuses.REJECTED);
            }, true)}
            {action("Follow up in a week", () => void followUp(format(addDays(today, 7), "yyyy-MM-dd")), true)}
          </>
        ) : (
          action("Done", () => void followUp(null), true)
        )}
        {action("Open", (event) => onOpen(application.id, event.currentTarget))}
      </Box>
    </Box>
  );
}

export interface NeedsAttentionCardProps {
  /** The applications in scope (the toolbar's filters applied). */
  applications: readonly Application[];
  /** Saves fields (here the follow-up date); rejects when it could not. */
  onUpdate: (id: string, request: UpdateApplicationRequest) => Promise<unknown>;
  /** A status change (optimistic, `moveApplication`). */
  onMove: (id: string, status: ApplicationStatus) => void;
  /** Opens the application; `opener` is the item's Open button, where focus goes back. */
  onOpen: (id: string, opener: HTMLElement) => void;
  /**
   * The panel goes away (the page shows no applications any more) while
   * focus is in it: put focus somewhere on the page (its title), without
   * scrolling.
   */
  onFocusLeave?: () => void;
  /** The day it is ("YYYY-MM-DD"); today by default. */
  today?: string;
}

/**
 * NeedsAttentionCard Component
 *
 * The Applications page's panel of what needs attention today
 * (`needsAttention`), always shown: "Nothing needs you right now" when
 * nothing does. Each row has the company in bold and the job title muted,
 * why in words on a flag line (a late follow-up in the error colour, one due
 * today in the warning colour, no reply muted) and what to do about it. A
 * follow-up due or late: Done (clears the follow-up date) and Open. No reply
 * for three weeks (and no change for a week, so a follow-up just done does
 * not bring it back at once): Mark rejected, Follow up in a week (sets the
 * follow-up date, which takes it off the panel) and Open. Five show, then
 * "Show all (N)". An item done leaves focus on the panel's title; when the
 * panel goes with focus in it, `onFocusLeave` places it.
 */
export default function NeedsAttentionCard({ applications, today: todayProp, ...props }: NeedsAttentionCardProps) {
  const todayKey = todayProp ?? format(new Date(), "yyyy-MM-dd");
  const today = useMemo(() => calendarDay(todayKey), [todayKey]);
  const items = useMemo(() => needsAttention(applications, today), [applications, today]);
  return <AttentionCard items={items} today={today} {...props} />;
}

function AttentionCard({
  items,
  today,
  onUpdate,
  onMove,
  onOpen,
  onFocusLeave,
}: { items: AttentionItem[]; today: Date } & Omit<NeedsAttentionCardProps, "applications" | "today">) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const { showSnackbar } = useSnackbar();
  const [expanded, setExpanded] = useState(false);
  const onFocusLeaveRef = useRef(onFocusLeave);
  onFocusLeaveRef.current = onFocusLeave;

  // Going away, the card is still on the page while this runs: focus in it is handed on, not dropped.
  useLayoutEffect(() => {
    const card = cardRef.current;
    return () => {
      if (card?.contains(document.activeElement)) onFocusLeaveRef.current?.();
    };
  }, []);

  const onFollowUp = async (application: Application, day: string | null) => {
    try {
      await onUpdate(application.id, { follow_up_date: day });
    } catch {
      showSnackbar(
        day === null
          ? `Could not clear the follow-up for ${application.company_name}. Please try again.`
          : `Could not set a follow-up for ${application.company_name}. Please try again.`,
        "error"
      );
    }
  };

  const shown = expanded ? items : items.slice(0, SHOWN);

  return (
    <Box ref={cardRef} component="section" aria-labelledby={titleId} sx={panelSx}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, minHeight: 32 }}>
        <Typography
          ref={titleRef}
          id={titleId}
          tabIndex={-1}
          component="h2"
          variant="subtitle1"
          sx={{ fontWeight: 600, lineHeight: 1.4, outline: "none" }}
        >
          Needs attention
        </Typography>
        {items.length > 0 && <CountBadge count={items.length} />}
      </Box>
      {items.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Nothing needs you right now.
        </Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {shown.map((item) => (
            <AttentionRow
              key={item.application.id}
              item={item}
              today={today}
              onFollowUp={onFollowUp}
              onMove={onMove}
              onOpen={onOpen}
              // The item leaves the card once done: focus stays on the card.
              onDone={() => titleRef.current?.focus()}
            />
          ))}
        </Box>
      )}
      {items.length > SHOWN && (
        <Box sx={{ pt: 0.75, borderTop: 1, borderColor: "divider" }}>
          <Button size="small" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} sx={{ ml: -0.75 }}>
            {expanded ? "Show fewer" : `Show all (${items.length})`}
          </Button>
        </Box>
      )}
    </Box>
  );
}
