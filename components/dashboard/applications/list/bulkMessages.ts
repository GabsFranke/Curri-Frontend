import type { BulkApplicationsRequest, BulkApplicationsResponse } from "@/lib/api/applications";
import { dropTargetLabel } from "../board/boardColumns";
import type { ApplicationsT } from "../applicationsT";

/** One snackbar after a bulk action. */
export interface BulkMessage {
  message: string;
  severity: "success" | "warning" | "error";
}

/** The request failed, or did nothing: "Could not move the 3 applications. Please try again." */
export const bulkFailedMessage = (action: BulkApplicationsRequest["action"], count: number, t: ApplicationsT): string =>
  t("bulk.failed", { action, count });

/**
 * What a bulk action did, in one line: "Moved 5 applications to Rejected",
 * "Deleted 2 applications", "3 moved, 2 could not be moved". Applications
 * the server no longer has (deleted elsewhere) are said to be gone, as a
 * retry would not help: "3 moved, 2 no longer exist", "The 2 applications
 * no longer exist."
 */
export function bulkResultMessage(
  request: BulkApplicationsRequest,
  { succeeded, failed }: Pick<BulkApplicationsResponse, "succeeded" | "failed">,
  t: ApplicationsT
): BulkMessage {
  const gone = failed.length > 0 && failed.every((failure) => failure.reason === "not_found");
  if (succeeded.length === 0) {
    if (!gone) return { message: bulkFailedMessage(request.action, failed.length, t), severity: "error" };
    return { message: t("bulk.allGone", { count: failed.length }), severity: "warning" };
  }
  if (failed.length > 0) {
    return {
      message: t("bulk.partial", {
        action: request.action,
        reason: gone ? "gone" : "failed",
        succeeded: succeeded.length,
        failed: failed.length,
      }),
      severity: "warning",
    };
  }
  const message =
    request.action === "move"
      ? t("bulk.moved", { count: succeeded.length, target: dropTargetLabel(request.status, t) })
      : t("bulk.deleted", { count: succeeded.length });
  return { message, severity: "success" };
}
