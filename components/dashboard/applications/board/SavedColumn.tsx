"use client";

import React, { forwardRef, useCallback, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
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
  Skeleton,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  BookmarkRemoveOutlined as UnsaveIcon,
  CalendarTodayOutlined as DateIcon,
  ChevronLeft as CollapseIcon,
  ChevronRight as ExpandIcon,
  ErrorOutlined as ErrorIcon,
  MoreHoriz as MoreIcon,
  OpenInNew as OpenPostingIcon,
  PlaceOutlined as PlaceIcon,
  WorkOutlined as JobsForYouIcon,
} from "@mui/icons-material";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import type { SavedJob } from "@/lib/api/applications";
import type { ApplicationStatus } from "../../cv-management/types";
import { matchTierFilterLabels } from "@/lib/jobs/jobFilters";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { formatJobLocation, isHttpUrl } from "@/lib/jobs/jobUtils";
import { JOBS_FOR_YOU_PATH } from "@/lib/jobs/boardUrlState";
import CompanyTile from "@/components/jobs/CompanyTile";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import AddToChatButton from "@/components/ui/AddToChatButton";
import type { ChatContextInput } from "@/store/chatContextStore";
import { formatDay } from "../applicationDates";
import type { ApplicationsT } from "../applicationsT";
import ColumnShell, { ColumnDot, columnSurface } from "./ColumnShell";
import {
  CARD_MORE_CLASS,
  CARD_TITLE_ATTR,
  CardLine,
  CardTitle,
  MoveToItem,
  NoDrag,
  aboveTitleSx,
  boardCardSx,
  cardRoleSx,
} from "./ApplicationBoardCard";
import { DROP_TARGETS, SAVED_TARGET, dropTargetLabel } from "./boardColumns";

/** localStorage key of the Saved column folded to its rail, per viewer ("1" folded, "0" open; none: open). */
export const SAVED_COLLAPSED_KEY = "curri_applications_saved_collapsed";

/** How wide the folded Saved column is. */
export const SAVED_RAIL_WIDTH = 40;

/** Jobs For You's Saved view with the job open in its drawer. */
export const savedJobPath = (postingId: string): string =>
  `${JOBS_FOR_YOU_PATH}?view=saved&job=${encodeURIComponent(postingId)}`;

/** Marks a saved job's card (`data-saved-job="<posting id>"`). */
export const SAVED_CARD_ATTR = "data-saved-job";

/** What a dragged saved job's card carries (`active.data.current`). */
export interface SavedJobDragData {
  savedJob: SavedJob;
}

const companyOf = (job: SavedJob, t: ApplicationsT) => job.company || t("saved.unknownCompany");

/** The saved job as chat context, labelled "Role at Company" as an application's card is. */
export function savedJobChatItem(job: SavedJob, t: ApplicationsT): ChatContextInput {
  return {
    id: `job-saved-${job.posting_id}`,
    type: "job",
    data: {
      postingId: job.posting_id,
      jobTitle: job.title || undefined,
      companyName: job.company || undefined,
      jobPostUrl: job.url || undefined,
    },
    label: job.title ? t("card.roleAtCompany", { role: job.title, company: companyOf(job, t) }) : companyOf(job, t),
  };
}

const readCollapsed = (): boolean | null => {
  try {
    const stored = window.localStorage.getItem(SAVED_COLLAPSED_KEY);
    return stored === null ? null : stored === "1";
  } catch {
    return null;
  }
};

const writeCollapsed = (collapsed: boolean) => {
  try {
    window.localStorage.setItem(SAVED_COLLAPSED_KEY, collapsed ? "1" : "0");
  } catch {
    // Storage blocked: the column still folds, only for this visit.
  }
};

interface SavedJobCardFaceProps extends React.HTMLAttributes<HTMLDivElement> {
  job: SavedJob;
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
}

/**
 * SavedJobCardFace Component
 *
 * What a saved job's card shows, as an application's card: the company's
 * tile and name on one line (Add to chat and "More" at its end), the role,
 * then where the job is, the day it was saved, and the match tier as a small
 * neutral tag when the job was scored.
 */
export const SavedJobCardFace = forwardRef<HTMLDivElement, SavedJobCardFaceProps>(function SavedJobCardFace(
  { job, titleProps, more, chat, lifted = false, placeholder = false, ...rootProps },
  ref
) {
  const t = useTranslations("app.applications");
  const locale = useLocale();
  const jobsText = useJobsText();
  const titleId = useId();
  const location = formatJobLocation({ location: job.location, isRemote: job.is_remote }, jobsText);
  return (
    <Card
      ref={ref}
      variant="outlined"
      component="article"
      aria-labelledby={lifted ? undefined : titleId}
      aria-hidden={lifted || undefined}
      {...rootProps}
      sx={boardCardSx({ lifted, placeholder })}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
        <CompanyTile name={companyOf(job, t)} />
        <CardTitle id={titleId} titleProps={lifted ? undefined : (titleProps ?? {})}>
          {companyOf(job, t)}
        </CardTitle>
        {chat}
        {more}
      </Box>
      {job.title && (
        <Typography variant="body2" title={job.title} sx={cardRoleSx}>
          {job.title}
        </Typography>
      )}
      {location && <CardLine icon={<PlaceIcon />}>{location}</CardLine>}
      <CardLine icon={<DateIcon />}>{t("saved.savedOn", { date: formatDay(job.saved_at, new Date(), locale) })}</CardLine>
      {job.match_tier && (
        <Box
          component="span"
          sx={{
            alignSelf: "flex-start",
            px: 0.75,
            py: 0.125,
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            typography: "caption",
            fontWeight: 600,
            lineHeight: 1.4,
            color: "text.secondary",
          }}
        >
          {matchTierFilterLabels(jobsText)[job.match_tier]}
        </Box>
      )}
    </Card>
  );
});

interface SavedJobActions {
  /** Opens the job in Jobs For You. */
  onOpen: (job: SavedJob) => void;
  /** Removes the job from the saved jobs. */
  onUnsave: (job: SavedJob) => void;
  /** Makes the job an application with this status (its menu's "Add to"). */
  onApply: (job: SavedJob, status: ApplicationStatus) => void;
}

/**
 * A saved job's card on the board. A click (or Enter) on it opens the job in
 * Jobs For You; it is dragged with the pointer from anywhere on it, or picked
 * up with Space on its title, onto a column to make it an application. The
 * "More" menu does that without dragging: Add to (every status), then Open
 * posting (a new tab), Open in Jobs For You, Remove from saved.
 */
function SavedJobCard({ job, onOpen, onUnsave, onApply }: { job: SavedJob } & SavedJobActions) {
  const t = useTranslations("app.applications");
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: `saved:${job.posting_id}`,
    data: { savedJob: job } satisfies SavedJobDragData,
    attributes: { roleDescription: t("saved.draggable") },
  });
  const company = companyOf(job, t);
  const chatItem = savedJobChatItem(job, t);
  const closeMenuAnd = (action: () => void) => () => {
    setMenuAnchor(null);
    action();
  };
  // Pressing on "More" opens its menu: it never starts a drag.
  const stop = (event: React.SyntheticEvent) => event.stopPropagation();

  return (
    <>
      <SavedJobCardFace
        ref={setNodeRef}
        job={job}
        placeholder={isDragging}
        {...listeners}
        {...{ [SAVED_CARD_ATTR]: job.posting_id }}
        titleProps={{
          ...attributes,
          ref: setActivatorNodeRef,
          onClick: () => onOpen(job),
          ...{ [CARD_TITLE_ATTR]: "" },
        }}
        chat={
          <NoDrag>
            <AddToChatButton item={chatItem} label={chatItem.label} />
          </NoDrag>
        }
        more={
          <Box component="span" className={CARD_MORE_CLASS} sx={{ ...aboveTitleSx, display: "inline-flex", mr: -0.5 }}>
            <Tooltip title={t("saved.more")}>
              <IconButton
                size="small"
                aria-label={t("card.moreFor", { company })}
                aria-haspopup="menu"
                aria-expanded={Boolean(menuAnchor)}
                aria-controls={menuAnchor ? menuId : undefined}
                onMouseDown={stop}
                onTouchStart={stop}
                onKeyDown={stop}
                onClick={(event) => setMenuAnchor(event.currentTarget)}
                sx={{ color: "text.secondary" }}
              >
                <MoreIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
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
        {/* A heading to see: in the menu each item says it ("Add to Offer"). */}
        <ListSubheader aria-hidden sx={{ lineHeight: "32px", bgcolor: "transparent" }}>
          {t("saved.addTo")}
        </ListSubheader>
        {DROP_TARGETS.map((status) => (
          <MoveToItem
            key={status}
            status={status}
            aria-label={t("saved.addToTarget", { target: dropTargetLabel(status, t) })}
            onClick={closeMenuAnd(() => onApply(job, status))}
          />
        ))}
        <Divider />
        {isHttpUrl(job.url) && (
          <MenuItem
            component="a"
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMenuAnchor(null)}
          >
            <ListItemIcon>
              <OpenPostingIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t("saved.openPosting")}</ListItemText>
          </MenuItem>
        )}
        <MenuItem onClick={closeMenuAnd(() => onOpen(job))}>
          <ListItemIcon>
            <JobsForYouIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t("saved.openInJobs")}</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem onClick={closeMenuAnd(() => onUnsave(job))}>
          <ListItemIcon>
            <UnsaveIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t("saved.remove")}</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}

export interface SavedColumnProps extends SavedJobActions {
  /** The saved jobs on the board (the search applied), newest saved first. */
  jobs: readonly SavedJob[];
  /** The saved jobs before the search: with none, the open column says where they come from. */
  total: number;
  /** Nothing loaded yet. */
  loading: boolean;
  /** Loading failed, with nothing to show. */
  failed: boolean;
  onRetry: () => void;
}

/** Visually hidden, still read. */
const srOnlySx = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

/**
 * The folded column: a narrow rail with its name and count, and the button
 * that opens it. When the saved jobs could not load, an error mark that
 * retries takes the count's place, and the failure is announced.
 */
function SavedRail({
  count,
  loading,
  failed,
  onExpand,
  onRetry,
  toggleRef,
}: {
  count: number;
  loading: boolean;
  failed: boolean;
  onExpand: () => void;
  onRetry: () => void;
  toggleRef: React.Ref<HTMLButtonElement>;
}) {
  const t = useTranslations("app.applications");
  const headingId = useId();
  return (
    <Box
      component="section"
      aria-labelledby={headingId}
      data-board-column={SAVED_TARGET}
      sx={(theme) => ({
        width: SAVED_RAIL_WIDTH,
        flexShrink: 0,
        borderRadius: `${theme.tokens.radius.lg - 2}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: columnSurface(theme),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 1,
        pt: 0.75,
        pb: 1.5,
      })}
    >
      <Tooltip title={t("saved.show")} placement="right">
        <IconButton ref={toggleRef} size="small" aria-label={t("saved.show")} aria-expanded={false} onClick={onExpand}>
          <ExpandIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {!loading && !failed && (
        <Box
          component="span"
          sx={(theme) => ({ typography: "caption", fontFamily: theme.tokens.font.mono, fontWeight: 500, color: "text.secondary" })}
        >
          {count}
        </Box>
      )}
      {failed && (
        <>
          <Box component="span" role="alert" sx={srOnlySx}>
            {t("saved.loadFailed")}
          </Box>
          <Tooltip title={t("saved.loadFailedRetry")} placement="right">
            <IconButton size="small" aria-label={t("saved.loadFailedRetry")} onClick={onRetry} sx={{ color: "error.main" }}>
              <ErrorIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </>
      )}
      <Typography
        id={headingId}
        component="h2"
        variant="subtitle2"
        // Read bottom to top, as a spine.
        sx={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontWeight: 600, whiteSpace: "nowrap" }}
      >
        {t("board.columns.SAVED")}
      </Typography>
    </Box>
  );
}

/** The open column: its cards, a drop target of its own (dropping a saved job back there does nothing). */
function SavedJobsColumn({
  jobs,
  total,
  loading,
  failed,
  onRetry,
  onCollapse,
  toggleRef,
  ...actions
}: SavedColumnProps & { onCollapse: () => void; toggleRef: React.Ref<HTMLButtonElement> }) {
  const t = useTranslations("app.applications");
  const { setNodeRef } = useDroppable({ id: SAVED_TARGET });
  // The load failed: its message, never skeletons (the saved jobs may be loading again meanwhile).
  const waiting = loading && !failed;
  const empty =
    waiting || failed ? null : total === 0 ? (
      <>
        {t("saved.none")}
        <Box component="span" sx={{ display: "block", mt: 0.5 }}>
          {t("saved.noneHint")}
        </Box>
      </>
    ) : (
      t("saved.noMatch")
    );
  return (
    <ColumnShell
      ref={setNodeRef}
      id={SAVED_TARGET}
      title={t("board.columns.SAVED")}
      marker={<ColumnDot color="text.disabled" />}
      count={jobs.length}
      empty={empty}
      action={
        <Tooltip title={t("saved.hide")}>
          <IconButton
            ref={toggleRef}
            size="small"
            aria-label={t("saved.hide")}
            aria-expanded
            onClick={onCollapse}
            sx={{ color: "text.secondary" }}
          >
            <CollapseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      }
    >
      {waiting &&
        [0, 1].map((key) => (
          <li key={key} aria-hidden>
            <Skeleton variant="rounded" height={88} />
          </li>
        ))}
      {failed && (
        <Box component="li" sx={{ py: 3, px: 1, textAlign: "center" }}>
          <Typography role="alert" variant="caption" sx={{ color: "text.secondary" }}>
            {t("saved.loadFailed")}{" "}
            <Link
              component="button"
              type="button"
              variant="caption"
              onClick={onRetry}
              sx={{ fontWeight: 600, verticalAlign: "baseline" }}
            >
              {t("saved.retry")}
            </Link>
          </Typography>
        </Box>
      )}
      {jobs.map((job) => (
        <li key={job.posting_id}>
          <SavedJobCard job={job} {...actions} />
        </li>
      ))}
    </ColumnShell>
  );
}

/**
 * SavedColumn Component
 *
 * The board's first column: the jobs saved in Jobs For You and not applied
 * to yet. It starts open and folds to a narrow rail with its name and count
 * (open, the board scrolls sideways beside the chat on a 1440px screen); the
 * viewer's choice is kept in localStorage.
 */
export default function SavedColumn(props: SavedColumnProps) {
  const { jobs, loading, failed } = props;
  const [collapsed, setCollapsed] = useState(() => readCollapsed() ?? false);
  /** The toggle was pressed: focus goes to the one that replaces it. */
  const toggled = useRef(false);
  const toggleRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !toggled.current) return;
    toggled.current = false;
    button.focus();
  }, []);

  const choose = (next: boolean) => {
    toggled.current = true;
    setCollapsed(next);
    writeCollapsed(next);
  };

  return collapsed ? (
    <SavedRail
      count={jobs.length}
      loading={loading}
      failed={failed}
      onExpand={() => choose(false)}
      onRetry={props.onRetry}
      toggleRef={toggleRef}
    />
  ) : (
    <SavedJobsColumn {...props} onCollapse={() => choose(true)} toggleRef={toggleRef} />
  );
}
