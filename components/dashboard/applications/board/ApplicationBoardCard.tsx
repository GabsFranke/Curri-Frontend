"use client";

import React, { forwardRef, useId } from "react";
import { Box, Card, Link, ListItemIcon, ListItemText, MenuItem, Typography, type MenuItemProps } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import {
  AddCommentOutlined as AddToChatIcon,
  CalendarTodayOutlined as DateIcon,
  DescriptionOutlined as CvIcon,
  OpenInFull as OpenIcon,
} from "@mui/icons-material";
import { useDraggable } from "@dnd-kit/core";
import type { Application } from "@/lib/api/applications";
import type { ApplicationStatus } from "../../cv-management/types";
import AddToChatButton, { useAddToChat } from "@/components/ui/AddToChatButton";
import EntityMenu from "@/components/ui/EntityMenu";
import type { ChatContextInput } from "@/store/chatContextStore";
import { statusDotColor } from "../applicationStatus";
import { formatDay } from "../applicationDates";
import { attentionText, type AttentionItem } from "../attention/needsAttention";
import { DROP_TARGETS, closedOutcome, dropTargetLabel } from "./boardColumns";

/** Marks a card (`data-application-card="<id>"`) and its title, where focus goes back to. */
export const CARD_ATTR = "data-application-card";
export const CARD_TITLE_ATTR = "data-application-card-title";

/**
 * The title stretches its click target over the whole card (`::after`, as on
 * the Jobs For You card); the card's controls sit above it and do only their
 * own action. Keyboard focus on the title outlines the card.
 */
export const stretchedTitleSx = {
  position: "static",
  color: "text.primary",
  font: "inherit",
  textAlign: "left",
  verticalAlign: "baseline",
  // The card's own radius, so the focus ring follows its corners instead of being clipped by them.
  "&::after": {
    content: '""',
    position: "absolute",
    inset: 0,
    borderRadius: (theme: Theme) => `${theme.tokens.radius.md}px`,
    zIndex: 0,
  },
  "&:focus-visible": { outline: "none" },
  "&:focus-visible::after": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
} as const;

/** Above the stretched title, so the control gets its own clicks. */
export const aboveTitleSx = { position: "relative", zIndex: 1 } as const;

const stopDrag = (event: React.SyntheticEvent) => event.stopPropagation();

/**
 * Around a control on a draggable card (Add to chat, the menu), above its
 * stretched title: pressing it (mouse, touch or a key) never starts a drag.
 */
export function NoDrag({ children, sx, className }: { children: React.ReactNode; sx?: SxProps<Theme>; className?: string }) {
  return (
    <Box
      component="span"
      className={className}
      onMouseDown={stopDrag}
      onTouchStart={stopDrag}
      onKeyDown={stopDrag}
      sx={[{ ...aboveTitleSx, display: "inline-flex" }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {children}
    </Box>
  );
}

/** What a dragged card carries (`active.data.current`). */
export interface ApplicationDragData {
  application: Application;
}

/** What a card shows of an application (a pending one has no more). */
export type ApplicationCardFields = Pick<
  Application,
  "company_name" | "job_title" | "cv" | "application_date" | "follow_up_date" | "status" | "stage"
>;

/** One caption line of the card: an optional small icon and its text, cut to one line. */
const lineSx = {
  display: "flex",
  alignItems: "center",
  gap: 0.5,
  minWidth: 0,
  color: "text.secondary",
  "& .MuiSvgIcon-root": { fontSize: 14, flexShrink: 0 },
} as const;

const ellipsisSx = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

export function CardLine({ icon, children, color }: { icon?: React.ReactNode; children: string; color?: string }) {
  return (
    <Typography component="div" variant="caption" sx={[lineSx, color ? { color } : {}]}>
      {icon}
      <Box component="span" title={children} sx={ellipsisSx}>
        {children}
      </Box>
    </Typography>
  );
}

/** A card's role line: one line, a little smaller than body text, as the prototype's cards. */
export const cardRoleSx = (theme: Theme) => ({ ...ellipsisSx, lineHeight: 1.35, fontSize: theme.typography.pxToRem(13) });

/** The class of a card's "More" button: shown on hover or focus (always on touch screens). */
export const CARD_MORE_CLASS = "board-card-more";

/** A card's own icon buttons are 26px. */
const CARD_BUTTON = 26;

/** The company's first letter on a small tile (22px), as the prototype's cards and rows draw it. */
export function CompanyTile({ name }: { name: string }) {
  const letter = Array.from(name.trim())[0]?.toLocaleUpperCase() ?? "";
  return (
    <Box
      component="span"
      aria-hidden
      sx={(theme) => ({
        width: 22,
        height: 22,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
        borderRadius: `${theme.tokens.radius.sm}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.alternate",
        typography: "caption",
        fontFamily: theme.tokens.font.display,
        fontWeight: 650,
        lineHeight: 1,
        color: "text.primary",
      })}
    >
      {letter}
    </Box>
  );
}

/**
 * A board card's surface: outlined on the paper, its border the accent line
 * on hover, its "More" button folded away until hover or focus. `lifted`:
 * the copy under the pointer while dragged; `placeholder`: the faded copy
 * left in its column; `pending`: dimmed while the server makes it; `fresh`:
 * just added, an accent ring that fades.
 */
export const boardCardSx =
  ({ lifted = false, placeholder = false, pending = false, fresh = false }) =>
  (theme: Theme) => ({
    position: "relative",
    p: 1.25,
    display: "flex",
    flexDirection: "column",
    gap: 0.75,
    minWidth: 0,
    borderRadius: `${theme.tokens.radius.md}px`,
    borderColor: "divider",
    bgcolor: "background.paper",
    cursor: pending ? "default" : "grab",
    boxShadow: fresh ? `0 0 0 2px ${theme.palette.primary.main}` : "none",
    transition: [
      ["border-color", theme.tokens.motion.fast],
      ["opacity", theme.tokens.motion.fast],
      ["box-shadow", theme.tokens.motion.slow],
    ]
      .map(([property, ms]) => `${property} ${ms}ms ${theme.tokens.motion.easing}`)
      .join(", "),
    "& .MuiIconButton-root": { width: CARD_BUTTON, height: CARD_BUTTON },
    // Folded away, the slot also gives back the gap before it.
    [`& .${CARD_MORE_CLASS}`]: {
      width: 0,
      ml: -1,
      opacity: 0,
      overflow: "hidden",
      flexShrink: 0,
      transition: ["width", "margin", "opacity"]
        .map((property) => `${property} ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`)
        .join(", "),
    },
    [`&:hover .${CARD_MORE_CLASS}, &:focus-within .${CARD_MORE_CLASS}, & .${CARD_MORE_CLASS}:has([aria-expanded="true"])`]: {
      width: CARD_BUTTON,
      ml: 0,
      opacity: 1,
    },
    "@media (hover: none)": { [`& .${CARD_MORE_CLASS}`]: { width: CARD_BUTTON, ml: 0, opacity: 1 } },
    ...(!pending && { "&:hover": { borderColor: theme.palette.primary.line } }),
    ...(lifted && { borderColor: "primary.main", boxShadow: theme.tokens.shadow.lg, cursor: "grabbing" }),
    ...(placeholder && { opacity: 0.4 }),
    // Focus may rest on a pending card (a saved job moved by keyboard).
    ...(pending && { opacity: 0.6, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 } }),
    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
  });

/** A board card's title (h3): the company, on one line. */
export function CardTitle({
  id,
  children,
  titleProps,
}: {
  id?: string;
  children: string;
  /** Props of the title button; without them the title is text (a lifted or pending card). */
  titleProps?: React.ComponentPropsWithRef<"button">;
}) {
  return (
    <Typography
      id={id}
      component="h3"
      variant="body2"
      title={children}
      sx={(theme) => ({ ...ellipsisSx, flex: 1, fontWeight: 600, lineHeight: 1.35, fontSize: theme.typography.pxToRem(13) })}
    >
      {titleProps ? (
        <Link
          component="button"
          type="button"
          underline="hover"
          {...titleProps}
          sx={{ ...stretchedTitleSx, ...ellipsisSx, display: "block", maxWidth: "100%" }}
        >
          {children}
        </Link>
      ) : (
        children
      )}
    </Typography>
  );
}

interface ApplicationCardFaceProps extends React.HTMLAttributes<HTMLDivElement> {
  application: ApplicationCardFields;
  /** Why it needs attention today (an open application's flag), or null. */
  flag?: AttentionItem | null;
  /** Just added: an accent ring for a moment. */
  fresh?: boolean;
  /** Props of the title button: the card's click target and its drag handle for the keyboard. */
  titleProps?: React.ComponentPropsWithRef<"button">;
  /** The "More" button, beside the title. */
  more?: React.ReactNode;
  /** The Add to chat button, between the title and "More". */
  chat?: React.ReactNode;
  /** The copy under the pointer while the card is dragged. */
  lifted?: boolean;
  /** The card is being dragged: a faded placeholder stays in its column. */
  placeholder?: boolean;
  /** A saved job the server is making an application: dimmed, its title plain text. */
  pending?: boolean;
}

/** A flag's colour: a late follow-up in the error colour, one due today in the warning colour, no reply muted. */
const FLAG_COLORS: Record<AttentionItem["reason"], string> = {
  "follow-up-late": "error.text",
  "follow-up-today": "warning.text",
  "no-reply": "text.secondary",
};

/**
 * ApplicationCardFace Component
 *
 * What a card shows, compact: the company's tile and name on one line (Add
 * to chat and "More" at its end), the role, then caption lines: the CV it
 * was sent with and the day applied (an upcoming follow-up's day instead),
 * the flag when it needs attention (a follow-up due or late, no reply) and,
 * once closed, how it ended in italics. The title stretches its click
 * target over the card.
 */
export const ApplicationCardFace = forwardRef<HTMLDivElement, ApplicationCardFaceProps>(function ApplicationCardFace(
  { application, flag = null, fresh = false, titleProps, more, chat, lifted = false, placeholder = false, pending = false, ...rootProps },
  ref
) {
  const titleId = useId();
  const outcome = closedOutcome(application);
  // An upcoming follow-up takes the date's place; a due or late one is the flag, under the day applied.
  const followUpFlagged = flag?.reason === "follow-up-late" || flag?.reason === "follow-up-today";
  const dateText =
    application.follow_up_date && !outcome && !followUpFlagged
      ? `Follow-up ${formatDay(application.follow_up_date)}`
      : `Applied ${formatDay(application.application_date)}`;

  return (
    <Card
      ref={ref}
      variant="outlined"
      component="article"
      aria-labelledby={lifted ? undefined : titleId}
      aria-hidden={lifted || undefined}
      aria-busy={pending || undefined}
      data-fresh={fresh || undefined}
      {...rootProps}
      sx={boardCardSx({ lifted, placeholder, pending, fresh })}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
        <CompanyTile name={application.company_name} />
        <CardTitle id={titleId} titleProps={lifted || pending ? undefined : (titleProps ?? {})}>
          {application.company_name}
        </CardTitle>
        {chat}
        {more}
      </Box>

      {application.job_title && (
        <Typography variant="body2" title={application.job_title} sx={cardRoleSx}>
          {application.job_title}
        </Typography>
      )}
      {application.cv && <CardLine icon={<CvIcon />}>{application.cv.cv_name || "Untitled CV"}</CardLine>}
      <CardLine icon={<DateIcon />}>{dateText}</CardLine>
      {flag && !outcome && <CardLine color={FLAG_COLORS[flag.reason]}>{attentionText(flag)}</CardLine>}
      {outcome && (
        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: "italic", lineHeight: 1.4 }}>
          {outcome}
        </Typography>
      )}
    </Card>
  );
});

/** A status's dot as a menu item's icon. */
function StatusMenuDot({ status }: { status: ApplicationStatus }) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{ width: 8, height: 8, ml: 0.5, borderRadius: "50%", bgcolor: statusDotColor(status) }}
    />
  );
}

/** An item of a "Move to" menu: the status's dot and its name on the board ("Offer", "Rejected"). */
export function MoveToItem({ status, ...itemProps }: { status: ApplicationStatus } & MenuItemProps) {
  return (
    <MenuItem {...itemProps}>
      <ListItemIcon>
        <StatusMenuDot status={status} />
      </ListItemIcon>
      <ListItemText>{dropTargetLabel(status)}</ListItemText>
    </MenuItem>
  );
}

/** The application as chat context: its job, labelled "Role at Company". */
export function applicationChatItem(application: Application): ChatContextInput {
  return {
    id: `job-application-${application.id}`,
    type: "job",
    data: {
      applicationId: application.id,
      jobTitle: application.job_title ?? undefined,
      companyName: application.company_name,
      jobPostUrl: application.application_url ?? undefined,
      status: application.status,
    },
    label: application.job_title
      ? `${application.job_title} at ${application.company_name}`
      : application.company_name,
  };
}

export interface ApplicationBoardCardProps {
  application: Application;
  onOpen: (id: string) => void;
  onMove: (id: string, status: ApplicationStatus) => void;
  /** Deletes the application (its menu has confirmed it). */
  onDelete: (application: Application) => void;
  /** Why it needs attention today, or null. */
  flag?: AttentionItem | null;
  /** Just added: an accent ring for a moment. */
  fresh?: boolean;
}

/**
 * ApplicationBoardCard Component
 *
 * A card of the applications board. A click (or Enter) on it opens the
 * application; it is dragged with the pointer from anywhere on it, or picked
 * up with Space on its title for the keyboard. Add to chat makes its job
 * ("Role at Company") the chat's context. The "More" menu (`EntityMenu`,
 * shown on hover or focus) moves it without dragging: Move to (every other
 * status), then Open, Add to chat, and Delete confirmed inline.
 */
export default function ApplicationBoardCard({
  application,
  onOpen,
  onMove,
  onDelete,
  flag = null,
  fresh = false,
}: ApplicationBoardCardProps) {
  const addToChat = useAddToChat();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: application.id,
    data: { application } satisfies ApplicationDragData,
    attributes: { roleDescription: "draggable application" },
  });
  const company = application.company_name;
  const chatItem = applicationChatItem(application);

  return (
    <ApplicationCardFace
      ref={setNodeRef}
      application={application}
      flag={flag}
      fresh={fresh}
      placeholder={isDragging}
      {...listeners}
      {...{ [CARD_ATTR]: application.id }}
      titleProps={{
        ...attributes,
        ref: setActivatorNodeRef,
        onClick: () => onOpen(application.id),
        ...{ [CARD_TITLE_ATTR]: "" },
      }}
      chat={
        <NoDrag>
          <AddToChatButton item={chatItem} label={chatItem.label} />
        </NoDrag>
      }
      more={
        // The menu renders in a portal, but its events still bubble here: none of them starts a drag.
        <NoDrag className={CARD_MORE_CLASS} sx={{ mr: -0.5 }}>
          <EntityMenu
            label={`More for ${company}`}
            entityName="application"
            groups={[
              {
                heading: "Move to",
                actions: DROP_TARGETS.filter((status) => status !== application.status).map((status) => ({
                  label: dropTargetLabel(status),
                  icon: <StatusMenuDot status={status} />,
                  onClick: () => onMove(application.id, status),
                })),
              },
            ]}
            actions={[
              { label: "Open", icon: <OpenIcon fontSize="small" />, onClick: () => onOpen(application.id) },
              { label: "Add to chat", icon: <AddToChatIcon fontSize="small" />, onClick: () => addToChat(chatItem) },
            ]}
            onDelete={() => onDelete(application)}
            confirmQuestion={`Delete the application to ${company}?`}
            confirmNote="Its history goes with it. You can't undo this."
          />
        </NoDrag>
      }
    />
  );
}
