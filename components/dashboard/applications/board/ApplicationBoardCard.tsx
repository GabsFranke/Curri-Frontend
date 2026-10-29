"use client";

import React, { forwardRef, useId } from "react";
import { Box, Card, Link, ListItemIcon, ListItemText, MenuItem, Typography, type MenuItemProps } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import {
  AddCommentOutlined as AddToChatIcon,
  CalendarTodayOutlined as DateIcon,
  DescriptionOutlined as CvIcon,
  EventOutlined as FollowUpIcon,
  OpenInFull as OpenIcon,
} from "@mui/icons-material";
import { useDraggable } from "@dnd-kit/core";
import type { Application } from "@/lib/api/applications";
import type { ApplicationStatus } from "../../cv-management/types";
import CompanyAvatar from "@/components/jobs/CompanyAvatar";
import AddToChatButton, { useAddToChat } from "@/components/ui/AddToChatButton";
import EntityMenu from "@/components/ui/EntityMenu";
import type { ChatContextInput } from "@/store/chatContextStore";
import { getStatusColor, statusChipSx, statusDotColor } from "../applicationStatus";
import { followUpOf, formatDay } from "../applicationDates";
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
export function NoDrag({ children, sx }: { children: React.ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Box
      component="span"
      onMouseDown={stopDrag}
      onTouchStart={stopDrag}
      onKeyDown={stopDrag}
      sx={[{ ...aboveTitleSx, display: "inline-flex", mt: -0.5 }, ...(Array.isArray(sx) ? sx : [sx])]}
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

/**
 * A board card's surface: outlined on the paper, its border the accent line
 * on hover. `lifted`: the copy under the pointer while dragged;
 * `placeholder`: the faded copy left in its column; `pending`: dimmed while
 * the server makes it.
 */
export const boardCardSx =
  ({ lifted = false, placeholder = false, pending = false }) =>
  (theme: Theme) => ({
    position: "relative",
    p: 1.25,
    display: "flex",
    flexDirection: "column",
    gap: 0.5,
    borderRadius: `${theme.tokens.radius.md}px`,
    borderColor: "divider",
    bgcolor: "background.paper",
    transition: ["border-color", "box-shadow", "opacity"]
      .map((property) => `${property} ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`)
      .join(", "),
    ...(!pending && { "&:hover": { borderColor: theme.palette.primary.line, boxShadow: theme.tokens.shadow.sm } }),
    ...(lifted && { borderColor: "primary.main", boxShadow: theme.tokens.shadow.lg, cursor: "grabbing" }),
    ...(placeholder && { opacity: 0.4 }),
    // Focus may rest on a pending card (a saved job moved by keyboard).
    ...(pending && { opacity: 0.6, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 } }),
    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
  });

/** A board card's title (h3): the company, two lines at most. */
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
      variant="subtitle2"
      sx={{ flex: 1, minWidth: 0, fontWeight: 600, lineHeight: 1.35, overflowWrap: "anywhere" }}
    >
      {titleProps ? (
        <Link
          component="button"
          type="button"
          underline="hover"
          {...titleProps}
          sx={{
            ...stretchedTitleSx,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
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

/**
 * ApplicationCardFace Component
 *
 * What a card shows: the company's initials and name as the title (Add to
 * chat and "More" beside it), the role, then caption lines (the CV it was
 * sent with, the date applied), the follow-up flag while open (late in the
 * error colour) and, once closed, a soft status chip saying how it ended.
 * The title stretches its click target over the card.
 */
export const ApplicationCardFace = forwardRef<HTMLDivElement, ApplicationCardFaceProps>(function ApplicationCardFace(
  { application, titleProps, more, chat, lifted = false, placeholder = false, pending = false, ...rootProps },
  ref
) {
  const titleId = useId();
  const outcome = closedOutcome(application);
  const followUp =
    application.follow_up_date && !outcome ? followUpOf(application.follow_up_date) : null;

  return (
    <Card
      ref={ref}
      variant="outlined"
      component="article"
      aria-labelledby={lifted ? undefined : titleId}
      aria-hidden={lifted || undefined}
      aria-busy={pending || undefined}
      {...rootProps}
      sx={boardCardSx({ lifted, placeholder, pending })}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
        <CompanyAvatar
          name={application.company_name}
          size={22}
          sx={(theme) => ({ mt: 0.125, borderRadius: `${theme.tokens.radius.sm}px` })}
        />
        <CardTitle id={titleId} titleProps={lifted || pending ? undefined : (titleProps ?? {})}>
          {application.company_name}
        </CardTitle>
        {chat}
        {more}
      </Box>

      {application.job_title && (
        <Typography variant="body2" title={application.job_title} sx={{ ...ellipsisSx, lineHeight: 1.35 }}>
          {application.job_title}
        </Typography>
      )}
      {application.cv && <CardLine icon={<CvIcon />}>{application.cv.cv_name || "Untitled CV"}</CardLine>}
      <CardLine icon={<DateIcon />}>{`Applied ${formatDay(application.application_date)}`}</CardLine>
      {followUp && (
        <CardLine icon={<FollowUpIcon />} color={followUp.overdue ? "error.text" : "warning.text"}>
          {followUp.text}
        </CardLine>
      )}
      {outcome && (
        // The soft status chip, as a tag that wraps: an outcome is longer than a narrow card.
        <Box
          component="span"
          sx={[
            statusChipSx(getStatusColor(application.status)),
            {
              alignSelf: "flex-start",
              maxWidth: "100%",
              mt: 0.75,
              px: 0.75,
              py: 0.25,
              borderRadius: 1,
              typography: "caption",
              fontWeight: 600,
              lineHeight: 1.4,
            },
          ]}
        >
          {outcome}
        </Box>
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
}

/**
 * ApplicationBoardCard Component
 *
 * A card of the applications board. A click (or Enter) on it opens the
 * application; it is dragged with the pointer from anywhere on it, or picked
 * up with Space on its title for the keyboard. Add to chat makes its job
 * ("Role at Company") the chat's context. The "More" menu (`EntityMenu`)
 * moves it without dragging: Move to (every other status), then Open, Add
 * to chat, and Delete confirmed inline.
 */
export default function ApplicationBoardCard({ application, onOpen, onMove, onDelete }: ApplicationBoardCardProps) {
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
        <NoDrag sx={{ mr: -0.75 }}>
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
