import type { BulkApplicationsRequest, BulkApplicationsResponse } from "@/lib/api/applications";
import { dropTargetLabel } from "../board/boardColumns";

/** One snackbar after a bulk action. */
export interface BulkMessage {
  message: string;
  severity: "success" | "warning" | "error";
}

const applicationCount = (count: number) => `${count} ${count === 1 ? "application" : "applications"}`;

/** The request failed, or did nothing: "Could not move the 3 applications. Please try again." */
export const bulkFailedMessage = (action: BulkApplicationsRequest["action"], count: number): string =>
  `Could not ${action} ${count === 1 ? "the application" : `the ${count} applications`}. Please try again.`;

/**
 * What a bulk action did, in one line: "Moved 5 applications to Rejected",
 * "Deleted 2 applications", "3 moved, 2 could not be moved".
 */
export function bulkResultMessage(
  request: BulkApplicationsRequest,
  { succeeded, failed }: Pick<BulkApplicationsResponse, "succeeded" | "failed">
): BulkMessage {
  if (succeeded.length === 0) return { message: bulkFailedMessage(request.action, failed.length), severity: "error" };
  if (failed.length > 0) {
    const done = request.action === "move" ? "moved" : "deleted";
    return { message: `${succeeded.length} ${done}, ${failed.length} could not be ${done}`, severity: "warning" };
  }
  const message =
    request.action === "move"
      ? `Moved ${applicationCount(succeeded.length)} to ${dropTargetLabel(request.status)}`
      : `Deleted ${applicationCount(succeeded.length)}`;
  return { message, severity: "success" };
}
