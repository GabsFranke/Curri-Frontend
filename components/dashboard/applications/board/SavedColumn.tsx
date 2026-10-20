"use client";

import React, { forwardRef, useCallback, useId, useRef, useState } from "react";
import {
  Box,
  Card,
  Divider,
  IconButton,
  Link,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Skeleton,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  BookmarkBorder as SavedIcon,
  BookmarkRemoveOutlined as UnsaveIcon,
  ChevronLeft as CollapseIcon,
  ChevronRight as ExpandIcon,
  MoreVert as MoreVertIcon,
  OpenInNew as OpenPostingIcon,
  PlaceOutlined as PlaceIcon,
  WorkOutline as JobsForYouIcon,
} from "@mui/icons-material";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import type { SavedJob } from "@/lib/api/applications";
import { MATCH_TIER_FILTER_LABELS } from "@/lib/jobs/jobFilters";
import { formatJobLocation } from "@/lib/jobs/jobUtils";
import { JOBS_FOR_YOU_PATH } from "@/lib/jobs/boardUrlState";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { CountBadge } from "../../views/jobs-for-you/components/FilterPill";
import { aboveTitleSx } from "../../cv-gallery/CVGalleryCard";
import { formatDay } from "../applicationDates";
import ColumnShell from "./ColumnShell";
import { CardLine, CardTitle, boardCardSx } from "./ApplicationBoardCard";
import { SAVED_TARGET } from "./boardColumns";

/** localStorage key of the Saved column folded to its rail, per viewer ("1" folded, "0" open; none: by its jobs). */
export const SAVED_COLLAPSED_KEY = "curri_applications_saved_collapsed";

/** How wide the folded Saved column is. */
export const SAVED_RAIL_WIDTH = 40;

/** Jobs For You's Saved view with the job open in its drawer. */
export const savedJobPath = (postingId: string): string =>
  `${JOBS_FOR_YOU_PATH}?view=saved&job=${encodeURIComponent(postingId)}`;

/** What a dragged saved job's card carries (`active.data.current`). */
export interface SavedJobDragData {
  savedJob: SavedJob;
}

const companyOf = (job: SavedJob) => job.company || "Unknown company";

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
  /** The copy under the pointer while the card is dragged. */
  lifted?: boolean;
  /** The card is being dragged: a faded placeholder stays in its column. */
  placeholder?: boolean;
}

/**
 * SavedJobCardFace Component
 *
 * What a saved job's card shows, as an application's card: the company as
 * the title, then the job title, where the job is, the day it was saved,
 * and the match tier as a small neutral tag when the job was scored.
 */
export const SavedJobCardFace = forwardRef<HTMLDivElement, SavedJobCardFaceProps>(function SavedJobCardFace(
  { job, titleProps, more, lifted = false, placeholder = false, ...rootProps },
  ref
) {
  const titleId = useId();
  const location = formatJobLocation({ location: job.location, isRemote: job.is_remote });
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
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}>
        <CardTitle id={titleId} titleProps={lifted ? undefined : (titleProps ?? {})}>
          {companyOf(job)}
        </CardTitle>
        {more}
      </Box>
      {job.title && <CardLine>{job.title}</CardLine>}
      {location && <CardLine icon={<PlaceIcon />}>{location}</CardLine>}
      <CardLine>{`Saved ${formatDay(job.saved_at)}`}</CardLine>
      {job.match_tier && (
        <Box
          component="span"
          sx={{
            alignSelf: "flex-start",
            mt: 0.75,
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
          {MATCH_TIER_FILTER_LABELS[job.match_tier]}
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
}

/**
 * A saved job's card on the board. A click (or Enter) on it opens the job in
 * Jobs For You; it is dragged with the pointer from anywhere on it, or picked
 * up with Space on its title, onto a column to make it an application. The
 * "More" menu: Open posting (a new tab), Open in Jobs For You, Remove from
 * saved.
 */
function SavedJobCard({ job, onOpen, onUnsave }: { job: SavedJob } & SavedJobActions) {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: `saved:${job.posting_id}`,
    data: { savedJob: job } satisfies SavedJobDragData,
    attributes: { roleDescription: "draggable saved job" },
  });
  const company = companyOf(job);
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
        titleProps={{ ...attributes, ref: setActivatorNodeRef, onClick: () => onOpen(job) }}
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
              <MoreVertIcon fontSize="small" />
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
        {job.url && (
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
            <ListItemText>Open posting</ListItemText>
          </MenuItem>
        )}
        <MenuItem onClick={closeMenuAnd(() => onOpen(job))}>
          <ListItemIcon>
            <JobsForYouIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Open in Jobs For You</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem onClick={closeMenuAnd(() => onUnsave(job))}>
          <ListItemIcon>
            <UnsaveIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Remove from saved</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}

export interface SavedColumnProps extends SavedJobActions {
  /** The saved jobs on the board (the search applied), newest saved first. */
  jobs: readonly SavedJob[];
  /** The saved jobs before the search: with none the column starts folded. */
  total: number;
  /** Nothing loaded yet. */
  loading: boolean;
  /** Loading failed, with nothing to show. */
  failed: boolean;
  onRetry: () => void;
}

/** The folded column: a narrow rail with its name and count, and the button that opens it. */
function SavedRail({
  count,
  loading,
  onExpand,
  toggleRef,
}: {
  count: number;
  loading: boolean;
  onExpand: () => void;
  toggleRef: React.Ref<HTMLButtonElement>;
}) {
  const headingId = useId();
  return (
    <Box
      component="section"
      aria-labelledby={headingId}
      data-board-column={SAVED_TARGET}
      sx={{
        width: SAVED_RAIL_WIDTH,
        flexShrink: 0,
        borderRadius: 1,
        border: 1,
        borderColor: "transparent",
        bgcolor: "action.hover",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 1,
        pt: 0.75,
        pb: 1.5,
      }}
    >
      <Tooltip title="Show saved jobs" placement="right">
        <IconButton ref={toggleRef} size="small" aria-label="Show saved jobs" aria-expanded={false} onClick={onExpand}>
          <ExpandIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {!loading && <CountBadge count={count} />}
      <Typography
        id={headingId}
        component="h2"
        variant="subtitle2"
        // Read bottom to top, as a spine.
        sx={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontWeight: 600, whiteSpace: "nowrap" }}
      >
        Saved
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
  const { setNodeRef } = useDroppable({ id: SAVED_TARGET });
  const empty =
    loading || failed ? null : total === 0 ? (
      <>
        No saved jobs
        <Box component="span" sx={{ display: "block", mt: 0.5 }}>
          Jobs you save in Jobs For You show here.
        </Box>
      </>
    ) : (
      "No saved jobs"
    );
  return (
    <ColumnShell
      ref={setNodeRef}
      id={SAVED_TARGET}
      title="Saved"
      marker={<SavedIcon aria-hidden sx={{ fontSize: 16, color: "text.secondary" }} />}
      count={jobs.length}
      empty={empty}
      action={
        <Tooltip title="Hide saved jobs">
          <IconButton
            ref={toggleRef}
            size="small"
            aria-label="Hide saved jobs"
            aria-expanded
            onClick={onCollapse}
            sx={{ color: "text.secondary" }}
          >
            <CollapseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      }
    >
      {loading &&
        [0, 1].map((key) => (
          <li key={key} aria-hidden>
            <Skeleton variant="rounded" height={88} />
          </li>
        ))}
      {failed && (
        <Box component="li" sx={{ py: 3, px: 1, textAlign: "center" }}>
          <Typography role="alert" variant="caption" color="text.secondary">
            Could not load your saved jobs.{" "}
            <Link
              component="button"
              type="button"
              variant="caption"
              onClick={onRetry}
              sx={{ fontWeight: 600, verticalAlign: "baseline" }}
            >
              Retry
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
 * to yet. It folds to a narrow rail with its name and count; the viewer's
 * choice is kept in localStorage. Until the viewer chooses, it starts folded
 * when there are no saved jobs (decided once they load, and kept while the
 * board shows, so it never folds under a drag).
 */
export default function SavedColumn(props: SavedColumnProps) {
  const { jobs, total, loading, failed } = props;
  const [chosen, setChosen] = useState<boolean | null>(readCollapsed);
  const [byDefault, setByDefault] = useState<boolean | null>(null);
  if (chosen === null && byDefault === null && !loading) setByDefault(!failed && total === 0);
  // Loading with no choice: the rail, the narrowest guess.
  const collapsed = chosen ?? byDefault ?? true;
  /** The toggle was pressed: focus goes to the one that replaces it. */
  const toggled = useRef(false);
  const toggleRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !toggled.current) return;
    toggled.current = false;
    button.focus();
  }, []);

  const choose = (next: boolean) => {
    toggled.current = true;
    setChosen(next);
    writeCollapsed(next);
  };

  return collapsed ? (
    <SavedRail count={jobs.length} loading={loading} onExpand={() => choose(false)} toggleRef={toggleRef} />
  ) : (
    <SavedJobsColumn {...props} onCollapse={() => choose(true)} toggleRef={toggleRef} />
  );
}
