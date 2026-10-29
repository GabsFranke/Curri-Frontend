"use client";

import React, { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Card, Typography } from "@mui/material";
import {
  EventOutlined as FollowUpIcon,
  HourglassEmptyOutlined as NoReplyIcon,
  NotificationsActiveOutlined as AttentionIcon,
} from "@mui/icons-material";
import { addDays, format } from "date-fns";
import type { Application, UpdateApplicationRequest } from "@/lib/api/applications";
import { ApplicationStatuses, type ApplicationStatus } from "../../cv-management/types";
import { CountBadge } from "../../views/jobs-for-you/components/FilterPill";
import { useSnackbar } from "@/hooks/useSnackbar";
import { calendarDay } from "../applicationDates";
import { attentionText, needsAttention, type AttentionItem } from "./needsAttention";

/** Items shown before "Show all". */
const SHOWN = 5;

const ellipsisSx = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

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
  const late = reason === "follow-up-late";

  const followUp = async (day: string | null) => {
    onDone();
    setSaving(true);
    await onFollowUp(application, day);
    setSaving(false);
  };

  /** A primary action changes the application (and waits while its follow-up saves); the other opens it. */
  const action = (label: string, onClick: (event: React.MouseEvent<HTMLElement>) => void, primary = false) => (
    <Button
      size="small"
      color={primary ? "primary" : "inherit"}
      onClick={onClick}
      disabled={primary && saving}
      aria-describedby={textId}
      sx={{ whiteSpace: "nowrap", minWidth: 0, px: 1, ...(primary ? {} : { color: "text.secondary" }) }}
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
        columnGap: 1.5,
        rowGap: 0.5,
        px: 2,
        py: 0.75,
        borderTop: 1,
        borderColor: "divider",
      }}
    >
      <Box id={textId} sx={{ flex: "1 1 220px", minWidth: 0 }}>
        <Typography variant="body2" sx={ellipsisSx} title={application.job_title ?? undefined}>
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
          sx={(theme) => ({
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            color: late ? "error.text" : "text.secondary",
            "& .MuiSvgIcon-root": { fontSize: theme.typography.body2.fontSize },
          })}
        >
          {reason === "no-reply" ? <NoReplyIcon aria-hidden /> : <FollowUpIcon aria-hidden />}
          {attentionText(item)}
        </Typography>
      </Box>
      <Box sx={{ display: "flex", flexShrink: 0, ml: "auto", gap: 0.25 }}>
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
   * The card goes away (nothing needs attention any more) while focus is in
   * it, e.g. on its title after its last item was done: put focus somewhere
   * on the page (its title), without scrolling.
   */
  onFocusLeave?: () => void;
  /** The day it is ("YYYY-MM-DD"); today by default. */
  today?: string;
}

/**
 * NeedsAttentionCard Component
 *
 * A compact card of the applications that need attention today
 * (`needsAttention`), shown only when there is one: each with its company,
 * job title and why, in words (a late follow-up also in the error colour),
 * and what to do about it. A follow-up due or late: Done (clears the
 * follow-up date) and Open. No reply for three weeks (and no change for a
 * week, so a follow-up just done does not bring it back at once): Mark
 * rejected, Follow up in a week (sets the follow-up date, which takes it
 * off the card) and Open. Five show, then "Show all (N)". An item done leaves focus on the
 * card's title; when the card goes with focus in it, `onFocusLeave` places it.
 */
export default function NeedsAttentionCard({ applications, today: todayProp, ...props }: NeedsAttentionCardProps) {
  const todayKey = todayProp ?? format(new Date(), "yyyy-MM-dd");
  const today = useMemo(() => calendarDay(todayKey), [todayKey]);
  const items = useMemo(() => needsAttention(applications, today), [applications, today]);
  return items.length === 0 ? null : <AttentionCard items={items} today={today} {...props} />;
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
  const cardRef = useRef<HTMLElement>(null);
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
    <Card
      ref={cardRef}
      variant="outlined"
      component="section"
      aria-labelledby={titleId}
      sx={(theme) => ({ borderRadius: `${theme.tokens.radius.lg}px`, bgcolor: "background.paper" })}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, pt: 1.5, pb: 1 }}>
        <AttentionIcon aria-hidden fontSize="small" sx={{ color: "warning.text" }} />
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
        <CountBadge count={items.length} />
      </Box>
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
      {items.length > SHOWN && (
        <Box sx={{ px: 1, py: 0.5, borderTop: 1, borderColor: "divider" }}>
          <Button size="small" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
            {expanded ? "Show fewer" : `Show all (${items.length})`}
          </Button>
        </Box>
      )}
    </Card>
  );
}
