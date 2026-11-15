import type { Application } from "@/lib/api/applications";
import type { ApplicationStatus } from "../../cv-management/types";
import { statusLabel } from "../applicationStatus";
import type { ApplicationsT } from "../applicationsT";
import { calendarDay } from "../applicationDates";
import { flowNodeFullLabel, matchesFlowNode, type FlowNodeId } from "../summary/jobSearchFlow";

/**
 * The applications board: one column per stage, the closed applications
 * together. A card is dropped on a status (a drop target): an open column is
 * one target, Closed holds three. The saved jobs come first, in a Saved
 * column that is not a status (`SAVED_TARGET`). Pure, so the board, its
 * keyboard moves and the "Move to" menu agree.
 */

export type BoardColumnId = "APPLIED" | "INTERVIEWING" | "OFFER" | "CLOSED";

export interface BoardColumn {
  id: BoardColumnId;
  /** The statuses a card can be dropped as in this column, top to bottom. */
  targets: ApplicationStatus[];
}

export const BOARD_COLUMNS: readonly BoardColumn[] = [
  { id: "APPLIED", targets: ["APPLIED"] },
  { id: "INTERVIEWING", targets: ["INTERVIEWING"] },
  { id: "OFFER", targets: ["OFFER"] },
  { id: "CLOSED", targets: ["ACCEPTED", "REJECTED", "WITHDRAWN"] },
];

/** Every drop target in board order, also the order of the "Move to" menu. */
export const DROP_TARGETS: readonly ApplicationStatus[] = BOARD_COLUMNS.flatMap((column) => column.targets);

const columnIndexOf = (status: ApplicationStatus) =>
  BOARD_COLUMNS.findIndex((column) => column.targets.includes(status));

export const columnOf = (status: ApplicationStatus): BoardColumnId => BOARD_COLUMNS[columnIndexOf(status)]?.id ?? "CLOSED";

/** A drop target's name: its column's for an open one ("Offer"), the status for a closed one ("Rejected"). */
export const dropTargetLabel = (status: ApplicationStatus, t: ApplicationsT): string =>
  columnOf(status) === "CLOSED" ? statusLabel(status, t) : t(`board.columns.${columnOf(status)}`);

/** Newest day applied first (the day each card shows), then the latest added. */
const byNewest = (a: Application, b: Application) =>
  calendarDay(b.application_date).getTime() - calendarDay(a.application_date).getTime() ||
  b.created_at.localeCompare(a.created_at);

/** Each column's applications, newest first. */
export function groupByColumn(applications: readonly Application[]): Record<BoardColumnId, Application[]> {
  const columns: Record<BoardColumnId, Application[]> = { APPLIED: [], INTERVIEWING: [], OFFER: [], CLOSED: [] };
  for (const application of applications) columns[columnOf(application.status)].push(application);
  for (const column of Object.values(columns)) column.sort(byNewest);
  return columns;
}

/** The chart's outcomes of a closed application, one of which it is in. */
const CLOSED_OUTCOMES: readonly FlowNodeId[] = [
  "accepted",
  "declined",
  "rescinded",
  "rejected-applied",
  "rejected-interview",
  "withdrawn-applied",
  "withdrawn-interview",
];

/** How a closed application ended, in the chart's words ("Rejected after interviews"); null while open. */
export function closedOutcome(application: Pick<Application, "status" | "stage">, t: ApplicationsT): string | null {
  if (columnOf(application.status) !== "CLOSED") return null;
  const outcome = CLOSED_OUTCOMES.find((id) => matchesFlowNode(id, application));
  return outcome ? flowNodeFullLabel(outcome, t) : statusLabel(application.status, t);
}

/**
 * The Saved column, before Applied: saved jobs start there, and only a
 * saved job's card is carried over it (dropped there, it stays saved).
 */
export const SAVED_TARGET = "SAVED";

/** Where a card can be while it is carried: a status, or Saved. */
export type BoardTarget = ApplicationStatus | typeof SAVED_TARGET;

/** A place's name on the board: "Saved", or a drop target's (`dropTargetLabel`). */
export const boardTargetLabel = (target: BoardTarget, t: ApplicationsT): string =>
  target === SAVED_TARGET ? t("board.columns.SAVED") : dropTargetLabel(target, t);

/**
 * Where an arrow key takes a card carried by keyboard from `current`:
 * Left and Right to the column beside (into Closed at its first target),
 * Up and Down among Closed's targets. With `saved` (a saved job's card) the
 * Saved column comes before Applied. Null when it stays.
 */
export function nextDropTarget(
  current: BoardTarget,
  key: string,
  { saved = false }: { saved?: boolean } = {}
): BoardTarget | null {
  if (current === SAVED_TARGET) return key === "ArrowRight" ? BOARD_COLUMNS[0].targets[0] : null;
  const columnIndex = columnIndexOf(current);
  if (columnIndex === -1) return null;
  const { targets } = BOARD_COLUMNS[columnIndex];
  const row = targets.indexOf(current);
  switch (key) {
    case "ArrowLeft":
    case "ArrowRight": {
      const column = BOARD_COLUMNS[columnIndex + (key === "ArrowRight" ? 1 : -1)];
      if (column) return column.targets[0];
      return saved && key === "ArrowLeft" ? SAVED_TARGET : null;
    }
    case "ArrowUp":
    case "ArrowDown":
      return targets[row + (key === "ArrowDown" ? 1 : -1)] ?? null;
    default:
      return null;
  }
}
