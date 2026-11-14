"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Box, CircularProgress, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { format } from "date-fns";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import type { Application, SavedJob } from "@/lib/api/applications";
import type { PendingApplication } from "@/hooks/useApplications";
import type { ApplicationStatus } from "../../cv-management/types";
import { statusDotColor } from "../applicationStatus";
import { calendarDay } from "../applicationDates";
import { attentionOf } from "../attention/needsAttention";
import ApplicationBoardCard, {
  ApplicationCardFace,
  CARD_ATTR,
  CARD_TITLE_ATTR,
  type ApplicationDragData,
} from "./ApplicationBoardCard";
import ColumnShell, { ColumnDot, columnSurface } from "./ColumnShell";
import SavedColumn, {
  SAVED_CARD_ATTR,
  SavedJobCardFace,
  type SavedColumnProps,
  type SavedJobDragData,
} from "./SavedColumn";
import {
  BOARD_COLUMNS,
  DROP_TARGETS,
  SAVED_TARGET,
  boardTargetLabel,
  columnOf,
  dropTargetLabel,
  groupByColumn,
  nextDropTarget,
  type BoardColumn,
  type BoardColumnId,
  type BoardTarget,
} from "./boardColumns";

const ARROW_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

/** Space picks a card up (Enter opens it); Space or Enter drops it; Escape, or Tab out, cancels. */
const KEYBOARD_CODES = { start: ["Space"], cancel: ["Escape", "Tab"], end: ["Space", "Enter"] };

/** What a dragged card carries: an application, or a saved job. */
type BoardDragData = ApplicationDragData | SavedJobDragData;

const isDropTarget = (id: UniqueIdentifier | undefined | null): id is ApplicationStatus =>
  typeof id === "string" && (DROP_TARGETS as readonly string[]).includes(id);

const isBoardTarget = (id: UniqueIdentifier | undefined | null): id is BoardTarget =>
  id === SAVED_TARGET || isDropTarget(id);

const dataOf = (active: Active) => active.data.current as BoardDragData | undefined;

/** Where a dragged card comes from: its status, or Saved. */
const fromOf = (data: BoardDragData): BoardTarget =>
  "savedJob" in data ? SAVED_TARGET : data.application.status;

const isSavedDrag = (active: Active) => {
  const data = dataOf(active);
  return Boolean(data && "savedJob" in data);
};

/** Marks a saved job's pending card (`data-pending-job="<posting id>"`). */
const PENDING_ATTR = "data-pending-job";

/** The element of `root` whose `attribute` is `value` (compared, not put in a selector). */
const byAttribute = (root: HTMLElement, attribute: string, value: string) =>
  Array.from(root.querySelectorAll<HTMLElement>(`[${attribute}]`)).find(
    (element) => element.getAttribute(attribute) === value
  );

/** How long a new card's accent ring shows. */
export const FRESH_RING_MS = 2500;

/** An application this recent the first time the board shows it is new (just added here, or from a CV a moment ago). */
const NEW_WITHIN_MS = 2 * 60 * 1000;

const NO_IDS: ReadonlySet<string> = new Set();

/**
 * The applications the board has shown since the page loaded. Kept outside
 * the board, so one that unmounts and comes back (Board, List, Board) does
 * not ring its recent cards again.
 */
const seenIds = new Set<string>();

/**
 * The applications new to the board: each one shown for the first time and
 * made in the last two minutes, for `FRESH_RING_MS`. A card that moves
 * columns, or one a filter or the board coming back brings back, is not new.
 */
function useFreshIds(applications: readonly Application[]): ReadonlySet<string> {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(NO_IDS);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const now = Date.now();
    const added: string[] = [];
    for (const application of applications) {
      if (seenIds.has(application.id)) continue;
      seenIds.add(application.id);
      if (now - Date.parse(application.created_at) < NEW_WITHIN_MS) added.push(application.id);
    }
    if (added.length === 0) return;
    setFresh((current) => new Set([...current, ...added]));
    timers.current.push(
      setTimeout(
        () => setFresh((current) => new Set([...current].filter((id) => !added.includes(id)))),
        FRESH_RING_MS
      )
    );
  }, [applications]);
  return fresh;
}

/** Today, as a calendar day; a new day once the date changes. */
function useToday(): Date {
  const key = format(new Date(), "yyyy-MM-dd");
  return useMemo(() => calendarDay(key), [key]);
}

/** The column's dot: its status colour, grey for Closed (its cards say how each ended). */
const columnDotColor = (column: BoardColumn) => (column.id === "CLOSED" ? "text.disabled" : statusDotColor(column.id));

interface CardActions {
  /** Moves an application; it may resolve to false when the move failed (its card goes back). */
  onMove: (id: string, status: ApplicationStatus) => void | Promise<boolean>;
  onOpen: (id: string) => void;
  onDelete: (application: Application) => void;
}

/** What the cards show beside the application: today (for their flags) and the new ones. */
interface CardContext {
  today: Date;
  fresh: ReadonlySet<string>;
}

/** A column's cards: the saved jobs on their way to it first (dimmed, not draggable), then its applications. */
function ColumnCards({
  applications,
  pending,
  today,
  fresh,
  ...actions
}: { applications: Application[]; pending: PendingApplication[] } & CardActions & CardContext) {
  const t = useTranslations("app.applications");
  return (
    <>
      {pending.map((card) => (
        <li key={`pending:${card.posting_id}`}>
          <ApplicationCardFace
            application={card}
            pending
            tabIndex={-1}
            {...{ [PENDING_ATTR]: card.posting_id }}
            more={
              // Where the card's "More" button will be, as large.
              <Box sx={{ width: 26, height: 26, mr: -0.5, flexShrink: 0, display: "grid", placeItems: "center" }}>
                <CircularProgress size={14} aria-label={t("board.adding", { company: card.company_name })} sx={{ color: "text.secondary" }} />
              </Box>
            }
          />
        </li>
      ))}
      {applications.map((application) => (
        <li key={application.id}>
          <ApplicationBoardCard
            application={application}
            flag={attentionOf(application, today)}
            fresh={fresh.has(application.id)}
            {...actions}
          />
        </li>
      ))}
    </>
  );
}

interface ColumnProps extends CardActions, CardContext {
  column: BoardColumn;
  applications: Application[];
  pending: PendingApplication[];
  /** Where the card being dragged comes from; null while none is. */
  draggedFrom: BoardTarget | null;
}

/** An open column: one drop target, its status. */
function OpenColumn({ column, applications, pending, draggedFrom, ...actions }: ColumnProps) {
  const t = useTranslations("app.applications");
  const { setNodeRef, isOver } = useDroppable({ id: column.targets[0] });
  return (
    <ColumnShell
      ref={setNodeRef}
      id={column.id}
      title={t(`board.columns.${column.id}`)}
      marker={<ColumnDot color={columnDotColor(column)} />}
      count={applications.length + pending.length}
      highlighted={isOver && draggedFrom !== null && draggedFrom !== column.targets[0]}
    >
      <ColumnCards applications={applications} pending={pending} {...actions} />
    </ColumnShell>
  );
}

/** One of Closed's drop targets: a labelled zone, shown while a card is dragged. */
function ClosedTarget({ status, current }: { status: ApplicationStatus; current: boolean }) {
  const t = useTranslations("app.applications");
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const active = isOver && !current;
  return (
    <Box
      ref={setNodeRef}
      data-drop-target={status}
      sx={(theme) => ({
        flex: 1,
        minHeight: 56,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        // The name at the top: the card carried over the zone covers its middle.
        justifyContent: "flex-start",
        gap: 0.25,
        pt: 1.5,
        px: 1,
        borderRadius: `${theme.tokens.radius.md}px`,
        border: "1px dashed",
        borderColor: active ? "primary.main" : "text.disabled",
        borderStyle: active ? "solid" : "dashed",
        bgcolor: active ? alpha(theme.palette.primary.main, 0.12) : "background.paper",
        transition: "background-color 0.15s ease, border-color 0.15s ease",
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      })}
    >
      <Typography
        component="span"
        variant="subtitle2"
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, fontWeight: 600 }}
      >
        <Box
          component="span"
          aria-hidden
          sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: statusDotColor(status) }}
        />
        {dropTargetLabel(status, t)}
      </Typography>
      {current && (
        <Typography component="span" variant="caption" sx={{ color: "text.secondary" }}>
          {t("board.whereItIs")}
        </Typography>
      )}
    </Box>
  );
}

/** Closed: Accepted, Rejected and Withdrawn cards; while a card is dragged, its three drop targets. */
function ClosedColumn({ column, applications, pending, draggedFrom, ...actions }: ColumnProps) {
  const t = useTranslations("app.applications");
  return (
    <ColumnShell
      id={column.id}
      title={t(`board.columns.${column.id}`)}
      marker={<ColumnDot color={columnDotColor(column)} />}
      count={applications.length + pending.length}
      overlay={
        draggedFrom !== null && (
          <Box
            sx={(theme) => ({
              position: "absolute",
              inset: 0,
              // Over the cards' own controls (their "More" buttons sit above the card).
              zIndex: 2,
              display: "flex",
              flexDirection: "column",
              gap: 1,
              // The column's own surface, opaque: the cards under it do not show through.
              bgcolor: "background.default",
              backgroundImage: `linear-gradient(${columnSurface(theme)}, ${columnSurface(theme)})`,
            })}
          >
            {column.targets.map((status) => (
              <ClosedTarget key={status} status={status} current={draggedFrom === status} />
            ))}
          </Box>
        )
      }
    >
      <ColumnCards applications={applications} pending={pending} {...actions} />
    </ColumnShell>
  );
}

/** The board's Saved column and what it needs (`onApply`: a saved job dropped on, or added to, a status). */
export interface BoardSaved extends SavedColumnProps {
  /** Saved jobs on their way to becoming applications: their cards show, dimmed, in their new columns. */
  pending: readonly PendingApplication[];
}

export interface ApplicationsBoardProps extends CardActions {
  /** The applications on the board (every filter applied). */
  applications: readonly Application[];
  /** The Saved column, first, and the cards of saved jobs becoming applications; without it neither shows. */
  saved?: BoardSaved;
}

const NO_PENDING: Record<BoardColumnId, PendingApplication[]> = { APPLIED: [], INTERVIEWING: [], OFFER: [], CLOSED: [] };

/**
 * ApplicationsBoard Component
 *
 * The applications as a board: Applied, Interviewing, Offer and Closed, each
 * with its count and its cards newest first, after the Saved column of jobs
 * saved in Jobs For You (when `saved` is given; open at first, it folds to
 * a narrow rail). Columns share the width, never under 176px (the folded
 * Saved column and the four others fit beside the chat on a 1440px screen;
 * narrower, the board scrolls sideways), and are as tall as the tallest one:
 * the page scrolls, not the columns. A card shows when its application needs
 * attention, and a new one (made in the last two minutes, shown for the
 * first time) has an accent ring for 2.5 seconds.
 *
 * A card moves by drag and drop (`onMove` with the new status; on its own
 * column nothing happens): with the mouse once it moved 6px (a click opens
 * it), on touch after a 200ms press, or with the keyboard: Space on the card
 * picks it up, Left and Right choose a column, Up and Down one of Closed's
 * targets, Space or Enter drops it and Escape cancels. While a card is
 * dragged, Closed shows its three drop targets (Accepted, Rejected,
 * Withdrawn) and the column under it turns primary. A saved job's card moves
 * the same way from Saved (`saved.onApply`), or with its menu's Add to, and
 * shows dimmed in its new column until the server has made it an
 * application; only it can go back over Saved, where a drop changes
 * nothing. Moved by keyboard or its menu, focus follows it: its pending
 * card, then its application's card, or back to it in Saved when that
 * failed. An application moved with its menu's Move to keeps focus on its
 * card in the new column (when the board's filter leaves it out, on the
 * card that took its place, the one before it or the column's heading; when
 * the move failed, on the card back where it was); after a saved job's
 * Remove from saved, focus goes to the saved card after it (or before it),
 * or to Saved's toggle when none is left. Screen readers hear where a card
 * is picked up, what it is over and where it lands.
 */
export default function ApplicationsBoard({ applications, saved, onMove, onOpen, onDelete }: ApplicationsBoardProps) {
  const t = useTranslations("app.applications");
  const [dragged, setDragged] = useState<BoardDragData | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  /** The saved job focus follows (moved by keyboard or its menu), by posting id. */
  const [followed, setFollowed] = useState<string | null>(null);
  /**
   * The application moved with its card's Move to, the status focus waits for, and its card's
   * column and place there when it was moved (`back`: the move failed and the card returns).
   */
  const [movedFromMenu, setMovedFromMenu] = useState<{
    id: string;
    status: ApplicationStatus;
    column: BoardColumnId;
    index: number;
    back: boolean;
  } | null>(null);
  /** Where the focus went after a move from a menu: a failed move takes it back to the card only from there. */
  const movedFocusRef = useRef<HTMLElement | null>(null);
  /** The saved job removed from its card's menu, and the saved job focus goes to then (null: it was the only one). */
  const [unsavedFromMenu, setUnsavedFromMenu] = useState<{ postingId: string; next: string | null } | null>(null);
  /** Where a card carried by keyboard is: the arrow keys move it, collisions follow it. */
  const keyboardTarget = useRef<BoardTarget | null>(null);
  const columns = useMemo(() => groupByColumn(applications), [applications]);
  const today = useToday();
  const fresh = useFreshIds(applications);
  const savedPending = saved?.pending;
  const pending = useMemo(() => {
    if (!savedPending?.length) return NO_PENDING;
    const byColumn: Record<BoardColumnId, PendingApplication[]> = { APPLIED: [], INTERVIEWING: [], OFFER: [], CLOSED: [] };
    for (const card of savedPending) byColumn[columnOf(card.status)].push(card);
    return byColumn;
  }, [savedPending]);
  const draggedFrom = dragged ? fromOf(dragged) : null;

  /** Makes a saved job an application with `status`; focus follows it. */
  const applySaved = (job: SavedJob, status: ApplicationStatus) => {
    setFollowed(job.posting_id);
    saved?.onApply(job, status);
  };

  /** A card's Move to: its card goes to another column, and focus with it (and back with it when the move fails). */
  const moveFromMenu = (id: string, status: ApplicationStatus) => {
    const from = applications.find((application) => application.id === id);
    if (!from) {
      void onMove(id, status);
      return;
    }
    const column = columnOf(from.status);
    const index = columns[column].indexOf(from);
    setMovedFromMenu({ id, status, column, index, back: false });
    void Promise.resolve(onMove(id, status)).then((moved) => {
      if (moved === false) setMovedFromMenu({ id, status: from.status, column, index, back: true });
    });
  };

  /** A saved card's Remove from saved: focus goes to the saved card after it, or before it. */
  const unsaveFromMenu = (job: SavedJob) => {
    const jobs = saved?.jobs ?? [];
    const at = jobs.findIndex((listed) => listed.posting_id === job.posting_id);
    const next = at === -1 ? undefined : (jobs[at + 1] ?? jobs[at - 1]);
    setUnsavedFromMenu({ postingId: job.posting_id, next: next?.posting_id ?? null });
    saved?.onUnsave(job);
  };

  // Focus follows a saved job moved by keyboard or its menu (its card goes from Saved at once): its
  // pending card, then its application's card once the server made it; when that failed, its card
  // back in Saved (or the first saved card, or Saved's toggle). Never scrolling. It stops when
  // focus went elsewhere, or the pointer was pressed anywhere meanwhile.
  useEffect(() => {
    if (!followed) return;
    const stop = () => setFollowed(null);
    document.addEventListener("pointerdown", stop, true);
    return () => document.removeEventListener("pointerdown", stop, true);
  }, [followed]);
  const savedJobs = saved?.jobs;
  useLayoutEffect(() => {
    const root = boardRef.current;
    if (!followed || !root) return;
    const pendingCard = byAttribute(root, PENDING_ATTR, followed);
    const active = document.activeElement;
    // Focus is nowhere (its element went), or on the pending card: it may be moved on.
    const lost = !active || active === document.body || !active.isConnected || active === pendingCard;
    const made = applications.find((application) => application.posting_id === followed);
    if (!made && pendingCard) {
      if (lost) pendingCard.focus({ preventScroll: true });
      return;
    }
    setFollowed(null);
    if (!lost) return;
    const target = made
      ? byAttribute(root, CARD_ATTR, made.id)?.querySelector<HTMLElement>(`[${CARD_TITLE_ATTR}]`)
      : ((byAttribute(root, SAVED_CARD_ATTR, followed) ?? root.querySelector<HTMLElement>(`[${SAVED_CARD_ATTR}]`))
          ?.querySelector<HTMLElement>(`[${CARD_TITLE_ATTR}]`) ??
        root.querySelector<HTMLElement>(`[data-board-column="${SAVED_TARGET}"] button`));
    target?.focus({ preventScroll: true });
  }, [followed, applications, savedPending, savedJobs]);

  // A card's menu took its card from under focus: focus goes to the card in its new column (off the
  // board, outside its filter: to the card that took its place in the old one, the one before it, or
  // that column's heading), back to the card when its move failed, or to the saved card that takes a
  // removed one's place (the first one, or Saved's toggle, without it). Never scrolling. In passive
  // effects: a card that stays in its column (Rejected to Accepted) keeps its menu, whose closing
  // focus trap takes focus back until then.
  useEffect(() => {
    const root = boardRef.current;
    if (!movedFromMenu || !root) return;
    const { id, status, column, index, back } = movedFromMenu;
    const application = applications.find((listed) => listed.id === id);
    if (application && application.status !== status) {
      // Not in its new column yet; or, after a failed move, it did not go back (a newer change stays).
      if (back) setMovedFromMenu(null);
      return;
    }
    setMovedFromMenu(null);
    const active = document.activeElement;
    const lost = !active || active === document.body || !active.isConnected;
    // The focus moved on since the move: a failed one leaves it there.
    if (back && !lost && active !== movedFocusRef.current) return;
    const titleOf = (card: HTMLElement | undefined) => card?.querySelector<HTMLElement>(`[${CARD_TITLE_ATTR}]`);
    const columnRoot = root.querySelector<HTMLElement>(`[data-board-column="${column}"]`);
    const cards = Array.from(columnRoot?.querySelectorAll<HTMLElement>(`[${CARD_ATTR}]`) ?? []);
    const target = application
      ? titleOf(byAttribute(root, CARD_ATTR, id))
      : (titleOf(cards[index] ?? cards[index - 1]) ?? columnRoot?.querySelector<HTMLElement>("h2"));
    movedFocusRef.current = target ?? null;
    target?.focus({ preventScroll: true });
  }, [movedFromMenu, applications]);
  useEffect(() => {
    const root = boardRef.current;
    if (!unsavedFromMenu || !root) return;
    const { postingId, next } = unsavedFromMenu;
    // Still listed.
    if (savedJobs?.some((job) => job.posting_id === postingId)) return;
    setUnsavedFromMenu(null);
    const card =
      (next ? byAttribute(root, SAVED_CARD_ATTR, next) : undefined) ?? root.querySelector<HTMLElement>(`[${SAVED_CARD_ATTR}]`);
    (
      card?.querySelector<HTMLElement>(`[${CARD_TITLE_ATTR}]`) ??
      root.querySelector<HTMLElement>(`[data-board-column="${SAVED_TARGET}"] button`)
    )?.focus({ preventScroll: true });
  }, [unsavedFromMenu, savedJobs]);

  const coordinateGetter = useCallback<KeyboardCoordinateGetter>((event, { context }) => {
    // An arrow key moves the card, or nothing: never the page under it.
    if (ARROW_KEYS.includes(event.code)) event.preventDefault();
    const from = keyboardTarget.current;
    const fromSaved = context.active ? isSavedDrag(context.active) : false;
    const to = from ? nextDropTarget(from, event.code, { saved: fromSaved }) : null;
    const rect = to ? context.droppableRects.get(to) : undefined;
    const card = context.collisionRect;
    if (!to || !rect || !card) return undefined;
    keyboardTarget.current = to;
    // The card sits in the middle of its target.
    return { x: rect.left + (rect.width - card.width) / 2, y: rect.top + (rect.height - card.height) / 2 };
  }, []);

  // A pointer is over what it points at (Saved only for a saved job); a card carried by keyboard is over its target.
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    if (args.pointerCoordinates) {
      const hits = pointerWithin(args);
      return isSavedDrag(args.active) ? hits : hits.filter((hit) => hit.id !== SAVED_TARGET);
    }
    const target = keyboardTarget.current;
    return target && args.droppableContainers.some((container) => container.id === target) ? [{ id: target }] : [];
  }, []);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter, keyboardCodes: KEYBOARD_CODES })
  );

  /** What the last announcement said the card is over (where it starts goes without saying). */
  const announcedOver = useRef<UniqueIdentifier | null>(null);
  const announcements = useMemo<Announcements>(() => {
    const nameOf = (active: Active) => {
      const data = dataOf(active);
      if (!data) return t("board.theApplication");
      return "savedJob" in data ? data.savedJob.company || t("board.theJob") : data.application.company_name;
    };
    const startOf = (active: Active) => {
      const data = dataOf(active);
      return data ? fromOf(data) : undefined;
    };
    const stays = (active: Active) => {
      const from = startOf(active);
      return from
        ? t("board.announce.staysIn", { name: nameOf(active), place: boardTargetLabel(from, t) })
        : t("board.announce.staysInColumn", { name: nameOf(active) });
    };
    return {
      onDragStart: ({ active }) => {
        const from = startOf(active);
        announcedOver.current = from ?? null;
        return from
          ? t("board.announce.pickedUpIn", { name: nameOf(active), place: boardTargetLabel(from, t) })
          : t("board.announce.pickedUp", { name: nameOf(active) });
      },
      onDragOver: ({ active, over }) => {
        const overId = over?.id ?? null;
        if (overId === announcedOver.current) return undefined;
        announcedOver.current = overId;
        return isBoardTarget(overId)
          ? t("board.announce.over", { name: nameOf(active), place: boardTargetLabel(overId, t) })
          : t("board.announce.notOver", { name: nameOf(active) });
      },
      onDragEnd: ({ active, over }) => {
        const from = startOf(active);
        if (!isDropTarget(over?.id) || over.id === from) return stays(active);
        return from === SAVED_TARGET
          ? t("board.announce.movedFromSaved", { name: nameOf(active), place: dropTargetLabel(over.id, t) })
          : t("board.announce.moved", { name: nameOf(active), place: dropTargetLabel(over.id, t) });
      },
      onDragCancel: ({ active }) => t("board.announce.cancelled", { stays: stays(active) }),
    };
  }, [t]);

  const handleDragStart = ({ active }: DragStartEvent) => {
    const data = dataOf(active) ?? null;
    keyboardTarget.current = data ? fromOf(data) : null;
    setDragged(data);
  };

  const handleDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
    const data = dataOf(active);
    keyboardTarget.current = null;
    setDragged(null);
    if (!data || !isDropTarget(over?.id)) return;
    if (!("savedJob" in data)) {
      if (over.id !== data.application.status) void onMove(data.application.id, over.id);
    } else if (activatorEvent instanceof KeyboardEvent) {
      // Its card leaves Saved with focus on it: focus follows it.
      applySaved(data.savedJob, over.id);
    } else {
      saved?.onApply(data.savedJob, over.id);
    }
  };

  const handleDragCancel = () => {
    keyboardTarget.current = null;
    setDragged(null);
  };

  // A card calls onMove from its menu only (a drop calls it above).
  const actions = { onMove: moveFromMenu, onOpen, onDelete, today, fresh };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t("board.instructions") } }}
    >
      <Box
        ref={boardRef}
        sx={{
          display: "flex",
          gap: 1.5,
          minHeight: 280,
          overflowX: "auto",
          pb: 0.75,
        }}
      >
        {saved && (
          <SavedColumn
            jobs={saved.jobs}
            total={saved.total}
            loading={saved.loading}
            failed={saved.failed}
            onRetry={saved.onRetry}
            onOpen={saved.onOpen}
            onUnsave={unsaveFromMenu}
            onApply={applySaved}
          />
        )}
        {BOARD_COLUMNS.map((column) => {
          const Column = column.id === "CLOSED" ? ClosedColumn : OpenColumn;
          return (
            <Column
              key={column.id}
              column={column}
              applications={columns[column.id]}
              pending={pending[column.id]}
              draggedFrom={draggedFrom}
              {...actions}
            />
          );
        })}
      </Box>
      <DragOverlay dropAnimation={null}>
        {dragged ? (
          "savedJob" in dragged ? (
            <SavedJobCardFace job={dragged.savedJob} lifted />
          ) : (
            <ApplicationCardFace application={dragged.application} flag={attentionOf(dragged.application, today)} lifted />
          )
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
