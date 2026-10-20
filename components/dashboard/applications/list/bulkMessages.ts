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

/** "1 no longer exists", "2 no longer exist". */
const noLongerExist = (count: number) => `no longer ${count === 1 ? "exists" : "exist"}`;

/**
 * What a bulk action did, in one line: "Moved 5 applications to Rejected",
 * "Deleted 2 applications", "3 moved, 2 could not be moved". Applications
 * the server no longer has (deleted elsewhere) are said to be gone, as a
 * retry would not help: "3 moved, 2 no longer exist", "The 2 applications
 * no longer exist."
 */
export function bulkResultMessage(
  request: BulkApplicationsRequest,
  { succeeded, failed }: Pick<BulkApplicationsResponse, "succeeded" | "failed">
): BulkMessage {
  const gone = failed.length > 0 && failed.every((failure) => failure.reason === "not_found");
  if (succeeded.length === 0) {
    if (!gone) return { message: bulkFailedMessage(request.action, failed.length), severity: "error" };
    const which = failed.length === 1 ? "The application" : `The ${failed.length} applications`;
    return { message: `${which} ${noLongerExist(failed.length)}.`, severity: "warning" };
  }
  if (failed.length > 0) {
    const done = request.action === "move" ? "moved" : "deleted";
    const why = gone ? noLongerExist(failed.length) : `could not be ${done}`;
    return { message: `${succeeded.length} ${done}, ${failed.length} ${why}`, severity: "warning" };
  }
  const message =
    request.action === "move"
      ? `Moved ${applicationCount(succeeded.length)} to ${dropTargetLabel(request.status)}`
      : `Deleted ${applicationCount(succeeded.length)}`;
  return { message, severity: "success" };
}
