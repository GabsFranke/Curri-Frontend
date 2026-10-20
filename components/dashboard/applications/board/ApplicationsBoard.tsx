"use client";

import React, { forwardRef, useCallback, useId, useMemo, useRef, useState } from "react";
import { Box, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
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
import type { Application } from "@/lib/api/applications";
import type { ApplicationStatus } from "../../cv-management/types";
import { CountBadge } from "../../views/jobs-for-you/components/FilterPill";
import { statusDotColor } from "../applicationStatus";
import ApplicationBoardCard, { ApplicationCardFace, type ApplicationDragData } from "./ApplicationBoardCard";
import {
  BOARD_COLUMNS,
  DROP_TARGETS,
  dropTargetLabel,
  groupByColumn,
  nextDropTarget,
  type BoardColumn,
} from "./boardColumns";

/** A column never gets narrower; below four of them side by side the board scrolls sideways. */
export const BOARD_COLUMN_MIN_WIDTH = 180;

const ARROW_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

/** Space picks a card up (Enter opens it); Space or Enter drops it; Escape, or Tab out, cancels. */
const KEYBOARD_CODES = { start: ["Space"], cancel: ["Escape", "Tab"], end: ["Space", "Enter"] };

const SCREEN_READER_INSTRUCTIONS = {
  draggable:
    "Press Enter to open this application. To move it, press Space to pick it up, then use the Left and Right " +
    "arrow keys to choose a column, and Up and Down to choose Accepted, Rejected or Withdrawn in Closed. " +
    "Press Space or Enter to drop it there, or Escape to cancel.",
};

const isDropTarget = (id: UniqueIdentifier | undefined | null): id is ApplicationStatus =>
  typeof id === "string" && (DROP_TARGETS as readonly string[]).includes(id);

const draggedOf = (active: Active) => (active.data.current as ApplicationDragData | undefined)?.application;

/** The column's dot: its status colour, grey for Closed (its cards say how each ended). */
const columnDotColor = (column: BoardColumn) => (column.id === "CLOSED" ? "text.disabled" : statusDotColor(column.id));

interface CardActions {
  onMove: (id: string, status: ApplicationStatus) => void;
  onOpen: (id: string) => void;
  onDelete: (application: Application) => void;
}

interface ColumnShellProps {
  column: BoardColumn;
  count: number;
  /** A dragged card is over it and would move. */
  highlighted?: boolean;
  /** Covers the cards while a card is dragged (Closed's drop targets). */
  overlay?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * A column: a quiet tinted surface with its name, a dot of its status
 * colour and the count, then its cards, which scroll inside it.
 */
const ColumnShell = forwardRef<HTMLElement, ColumnShellProps>(function ColumnShell(
  { column, count, highlighted = false, overlay, children },
  ref
) {
  const headingId = useId();
  return (
    <Box
      ref={ref}
      component="section"
      aria-labelledby={headingId}
      data-board-column={column.id}
      sx={(theme) => ({
        flex: "1 1 0",
        minWidth: BOARD_COLUMN_MIN_WIDTH,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        borderRadius: 1,
        border: 1,
        borderColor: highlighted ? "primary.main" : "transparent",
        bgcolor: highlighted ? alpha(theme.palette.primary.main, 0.08) : "action.hover",
        transition: "background-color 0.15s ease, border-color 0.15s ease",
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      })}
    >
      <Typography
        id={headingId}
        component="h2"
        variant="subtitle2"
        sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, pt: 1.25, pb: 1, fontWeight: 600 }}
      >
        <Box
          component="span"
          aria-hidden
          sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, bgcolor: columnDotColor(column) }}
        />
        {column.title}{" "}
        <CountBadge count={count} />
      </Typography>
      <Box sx={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <Box
          component="ul"
          aria-labelledby={headingId}
          sx={{
            listStyle: "none",
            m: 0,
            px: 1,
            pb: 1,
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 1,
          }}
        >
          {children}
          {count === 0 && (
            <Typography component="li" variant="caption" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
              No applications
            </Typography>
          )}
        </Box>
        {overlay}
      </Box>
    </Box>
  );
});

function ColumnCards({ applications, ...actions }: { applications: Application[] } & CardActions) {
  return applications.map((application) => (
    <li key={application.id}>
      <ApplicationBoardCard application={application} {...actions} />
    </li>
  ));
}

/** An open column: one drop target, its status. */
function OpenColumn({
  column,
  applications,
  dragged,
  ...actions
}: { column: BoardColumn; applications: Application[]; dragged: Application | null } & CardActions) {
  const { setNodeRef, isOver } = useDroppable({ id: column.targets[0] });
  return (
    <ColumnShell
      ref={setNodeRef}
      column={column}
      count={applications.length}
      highlighted={isOver && dragged !== null && dragged.status !== column.targets[0]}
    >
      <ColumnCards applications={applications} {...actions} />
    </ColumnShell>
  );
}

/** One of Closed's drop targets: a labelled zone, shown while a card is dragged. */
function ClosedTarget({ status, current }: { status: ApplicationStatus; current: boolean }) {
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
        borderRadius: 1,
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
        {dropTargetLabel(status)}
      </Typography>
      {current && (
        <Typography component="span" variant="caption" color="text.secondary">
          Where it is now
        </Typography>
      )}
    </Box>
  );
}

/** Closed: Accepted, Rejected and Withdrawn cards; while a card is dragged, its three drop targets. */
function ClosedColumn({
  column,
  applications,
  dragged,
  ...actions
}: { column: BoardColumn; applications: Application[]; dragged: Application | null } & CardActions) {
  return (
    <ColumnShell
      column={column}
      count={applications.length}
      overlay={
        dragged && (
          <Box
            sx={(theme) => ({
              position: "absolute",
              inset: 0,
              // Over the cards' own controls (their "More" buttons sit above the card).
              zIndex: 2,
              px: 1,
              pb: 1,
              display: "flex",
              flexDirection: "column",
              gap: 1,
              // The column's own surface, opaque: the cards under it do not show through.
              bgcolor: "background.default",
              backgroundImage: `linear-gradient(${theme.palette.action.hover}, ${theme.palette.action.hover})`,
              borderRadius: "0 0 4px 4px",
            })}
          >
            {column.targets.map((status) => (
              <ClosedTarget key={status} status={status} current={dragged.status === status} />
            ))}
          </Box>
        )
      }
    >
      <ColumnCards applications={applications} {...actions} />
    </ColumnShell>
  );
}

export interface ApplicationsBoardProps extends CardActions {
  /** The applications on the board (every filter applied). */
  applications: readonly Application[];
}

/**
 * ApplicationsBoard Component
 *
 * The applications as a board: Applied, Interviewing, Offer and Closed, each
 * with its count and its cards newest first. Columns share the width, never
 * under 180px (four fit beside the chat on a 1440px screen; narrower, the
 * board scrolls sideways), and scroll inside a board at most as tall as the
 * viewport.
 *
 * A card moves by drag and drop (`onMove` with the new status; on its own
 * column nothing happens): with the mouse once it moved 6px (a click opens
 * it), on touch after a 200ms press, or with the keyboard: Space on the card
 * picks it up, Left and Right choose a column, Up and Down one of Closed's
 * targets, Space or Enter drops it and Escape cancels. While a card is
 * dragged, Closed shows its three drop targets (Accepted, Rejected,
 * Withdrawn) and the column under it turns primary. Screen readers hear
 * where it is picked up, what it is over and where it lands.
 */
export default function ApplicationsBoard({ applications, onMove, onOpen, onDelete }: ApplicationsBoardProps) {
  const [dragged, setDragged] = useState<Application | null>(null);
  /** Where a card carried by keyboard is: the arrow keys move it, collisions follow it. */
  const keyboardTarget = useRef<ApplicationStatus | null>(null);
  const columns = useMemo(() => groupByColumn(applications), [applications]);

  const coordinateGetter = useCallback<KeyboardCoordinateGetter>((event, { context }) => {
    // An arrow key moves the card, or nothing: never the page under it.
    if (ARROW_KEYS.includes(event.code)) event.preventDefault();
    const from = keyboardTarget.current;
    const to = from ? nextDropTarget(from, event.code) : null;
    const rect = to ? context.droppableRects.get(to) : undefined;
    const card = context.collisionRect;
    if (!to || !rect || !card) return undefined;
    keyboardTarget.current = to;
    // The card sits in the middle of its target.
    return { x: rect.left + (rect.width - card.width) / 2, y: rect.top + (rect.height - card.height) / 2 };
  }, []);

  // A pointer is over what it points at; a card carried by keyboard is over its target.
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    if (args.pointerCoordinates) return pointerWithin(args);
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
    const nameOf = (active: Active) => draggedOf(active)?.company_name ?? "The application";
    const stays = (active: Active) => {
      const status = draggedOf(active)?.status;
      return `${nameOf(active)} stays in ${status ? dropTargetLabel(status) : "its column"}.`;
    };
    return {
      onDragStart: ({ active }) => {
        const status = draggedOf(active)?.status;
        announcedOver.current = status ?? null;
        return `Picked up ${nameOf(active)}${status ? `, in ${dropTargetLabel(status)}` : ""}.`;
      },
      onDragOver: ({ active, over }) => {
        const overId = over?.id ?? null;
        if (overId === announcedOver.current) return undefined;
        announcedOver.current = overId;
        return isDropTarget(overId)
          ? `${nameOf(active)} is over ${dropTargetLabel(overId)}.`
          : `${nameOf(active)} is not over a column.`;
      },
      onDragEnd: ({ active, over }) =>
        isDropTarget(over?.id) && over.id !== draggedOf(active)?.status
          ? `Moved ${nameOf(active)} to ${dropTargetLabel(over.id)}.`
          : stays(active),
      onDragCancel: ({ active }) => `Cancelled. ${stays(active)}`,
    };
  }, []);

  const handleDragStart = ({ active }: DragStartEvent) => {
    const application = draggedOf(active) ?? null;
    keyboardTarget.current = application?.status ?? null;
    setDragged(application);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    const application = draggedOf(active);
    keyboardTarget.current = null;
    setDragged(null);
    if (application && isDropTarget(over?.id) && over.id !== application.status) onMove(application.id, over.id);
  };

  const handleDragCancel = () => {
    keyboardTarget.current = null;
    setDragged(null);
  };

  const actions = { onMove, onOpen, onDelete };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
      accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_INSTRUCTIONS }}
    >
      <Box
        sx={{
          display: "flex",
          gap: 1.5,
          minHeight: 320,
          maxHeight: "calc(100vh - 48px)",
          overflowX: "auto",
          pb: 0.5,
        }}
      >
        {BOARD_COLUMNS.map((column) =>
          column.id === "CLOSED" ? (
            <ClosedColumn
              key={column.id}
              column={column}
              applications={columns.CLOSED}
              dragged={dragged}
              {...actions}
            />
          ) : (
            <OpenColumn
              key={column.id}
              column={column}
              applications={columns[column.id]}
              dragged={dragged}
              {...actions}
            />
          )
        )}
      </Box>
      <DragOverlay dropAnimation={null}>
        {dragged ? <ApplicationCardFace application={dragged} lifted /> : null}
      </DragOverlay>
    </DndContext>
  );
}

