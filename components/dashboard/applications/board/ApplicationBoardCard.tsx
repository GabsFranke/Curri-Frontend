"use client";

import React, { forwardRef, useId, useState } from "react";
import {
  Box,
  Card,
  Divider,
  IconButton,
  Link,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
  type MenuItemProps,
} from "@mui/material";
import type { Theme } from "@mui/material/styles";
import {
  CalendarTodayOutlined as DateIcon,
  DeleteOutline as DeleteIcon,
  DescriptionOutlined as CvIcon,
  EventOutlined as FollowUpIcon,
  MoreHoriz as MoreIcon,
  OpenInFull as OpenIcon,
} from "@mui/icons-material";
import { useDraggable } from "@dnd-kit/core";
import type { Application } from "@/lib/api/applications";
import type { ApplicationStatus } from "../../cv-management/types";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import CompanyAvatar from "@/components/jobs/CompanyAvatar";
import AddToChatButton from "@/components/ui/AddToChatButton";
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
  "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: "inherit", zIndex: 0 },
  "&:focus-visible": { outline: "none" },
  "&:focus-visible::after": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
} as const;

/** Above the stretched title, so the control gets its own clicks. */
export const aboveTitleSx = { position: "relative", zIndex: 1 } as const;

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

/** An item of a "Move to" menu: the status's dot and its name on the board ("Offer", "Rejected"). */
export function MoveToItem({ status, ...itemProps }: { status: ApplicationStatus } & MenuItemProps) {
  return (
    <MenuItem {...itemProps}>
      <ListItemIcon>
        <Box
          component="span"
          aria-hidden
          sx={{ width: 8, height: 8, ml: 0.5, borderRadius: "50%", bgcolor: statusDotColor(status) }}
        />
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
  onDelete: (application: Application) => void;
}

/**
 * ApplicationBoardCard Component
 *
 * A card of the applications board. A click (or Enter) on it opens the
 * application; it is dragged with the pointer from anywhere on it, or picked
 * up with Space on its title for the keyboard. Add to chat makes its job
 * ("Role at Company") the chat's context. The "More" menu moves it without
 * dragging: Move to (every other status), Open, Delete.
 */
export default function ApplicationBoardCard({ application, onOpen, onMove, onDelete }: ApplicationBoardCardProps) {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: application.id,
    data: { application } satisfies ApplicationDragData,
    attributes: { roleDescription: "draggable application" },
  });
  const company = application.company_name;
  const closeMenuAnd = (action: () => void) => () => {
    setMenuAnchor(null);
    action();
  };
  // Pressing on "More" opens its menu: it never starts a drag.
  const stop = (event: React.SyntheticEvent) => event.stopPropagation();

  return (
    <>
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
          // Pressing on Add to chat never starts a drag.
          <Box
            component="span"
            onMouseDown={stop}
            onTouchStart={stop}
            onKeyDown={stop}
            sx={{ ...aboveTitleSx, display: "inline-flex", mt: -0.5 }}
          >
            <AddToChatButton item={applicationChatItem(application)} />
          </Box>
        }
        more={
          <Tooltip title="More">
            <IconButton
              size="small"
              aria-label={`More for ${company}`}
              aria-haspopup="menu"
              aria-expanded={Boolean(menuAnchor)}
              aria-controls={menuAnchor ? menuId : undefined}
              onMouseDown={stop}
              onTouchStart={stop}
              onKeyDown={stop}
              onClick={(event) => setMenuAnchor(event.currentTarget)}
              sx={{ ...aboveTitleSx, mt: -0.5, mr: -0.75, color: "text.secondary" }}
            >
              <MoreIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        }
      />
      <Menu
        id={menuId}
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { ...jobsPaperSx, mt: 0.5, minWidth: 200 } }, list: { "aria-label": company } }}
      >
        <ListSubheader sx={{ lineHeight: "32px", bgcolor: "transparent" }}>Move to</ListSubheader>
        {DROP_TARGETS.filter((status) => status !== application.status).map((status) => (
          <MoveToItem key={status} status={status} onClick={closeMenuAnd(() => onMove(application.id, status))} />
        ))}
        <Divider />
        <MenuItem onClick={closeMenuAnd(() => onOpen(application.id))}>
          <ListItemIcon>
            <OpenIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Open</ListItemText>
        </MenuItem>
        <MenuItem onClick={closeMenuAnd(() => onDelete(application))} sx={{ color: "error.text" }}>
          <ListItemIcon sx={{ color: "inherit" }}>
            <DeleteIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}
