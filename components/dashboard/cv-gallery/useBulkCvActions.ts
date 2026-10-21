import { useCallback, useState } from "react";
import { useSWRConfig } from "swr";
import { CV_BULK_LIMIT, type BulkCvAction, type BulkCvActionResponse } from "@/lib/api/cv";
import { useApiClient } from "@/hooks/useApiClient";
import { isCvListKey } from "@/hooks/useCvList";
import { isApplicationsKey } from "@/hooks/useApplications";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useCVManagementStore } from "@/store/cvManagementStore";

/** Done with all, part or none of the CVs: e.g. "Deleted 3 CVs" or "Deleted 10 of 12 CVs". */
const DONE: Record<BulkCvAction, (count: string) => string> = {
  delete: (count) => `Deleted ${count}`,
  archive: (count) => `Archived ${count}`,
  restore: (count) => `Restored ${count}`,
  favorite: (count) => `Added ${count} to favorites`,
  unfavorite: (count) => `Removed ${count} from favorites`,
  add_tags: (count) => `Added tags to ${count}`,
  remove_tags: (count) => `Removed tags from ${count}`,
};

const FAILED: Record<BulkCvAction, string> = {
  delete: "Could not delete the CVs. Please try again.",
  archive: "Could not archive the CVs. Please try again.",
  restore: "Could not restore the CVs. Please try again.",
  favorite: "Could not add the CVs to favorites. Please try again.",
  unfavorite: "Could not remove the CVs from favorites. Please try again.",
  add_tags: "Could not add the tags. Please try again.",
  remove_tags: "Could not remove the tags. Please try again.",
};

const cvCount = (n: number) => `${n} ${n === 1 ? "CV" : "CVs"}`;

/** The one summary of a bulk action, e.g. "Deleted 10 of 12 CVs. 2 failed." */
export function bulkSummary(
  action: BulkCvAction,
  requested: number,
  { succeeded, failed }: BulkCvActionResponse
): string {
  const done = succeeded.length;
  const count = failed.length === 0 ? cvCount(done) : `${done} of ${cvCount(requested)}`;
  let message = `${DONE[action](count)}.`;
  if (failed.length > 0) message += ` ${failed.length} failed.`;
  if (failed.some((row) => row.reason === "tag_limit")) message += " A CV can have at most 30 tags.";
  return message;
}

interface UseBulkCvActionsOptions {
  /** The CVs the action succeeded on (e.g. to deselect them, so the failed ones stay selected for a retry). */
  onSucceeded?: (ids: string[]) => void;
}

/**
 * Runs one bulk action (`POST /cvs/bulk`, at most `CV_BULK_LIMIT` ids a
 * request: more go in several, one after another, their answers together in
 * request order; the ids of a request that failed fail with reason `error`)
 * and tidies up after it: deleted or archived CVs lose their tab and stop
 * being the active document (without navigating: the user is on the
 * gallery), a deleted CV stops being the CV List panel's selection, every
 * CV key is revalidated, and one snackbar sums it up. When every request
 * failed, the snackbar says the action failed.
 */
export function useBulkCvActions({ onSucceeded }: UseBulkCvActionsOptions = {}) {
  const apiClient = useApiClient();
  const { mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  // Requests in flight: a tile's Restore can start while a bulk delete runs.
  const [inFlight, setInFlight] = useState(0);

  const run = useCallback(
    async (action: BulkCvAction, ids: string[], tags?: string[]): Promise<BulkCvActionResponse | null> => {
      if (ids.length === 0) return null;
      setInFlight((count) => count + 1);
      try {
        const result: BulkCvActionResponse = { succeeded: [], failed: [] };
        let answered = false;
        let firstError: unknown;
        for (let start = 0; start < ids.length; start += CV_BULK_LIMIT) {
          const chunk = ids.slice(start, start + CV_BULK_LIMIT);
          try {
            const answer = await apiClient.bulkCvAction(action, chunk, tags);
            answered = true;
            result.succeeded.push(...answer.succeeded);
            result.failed.push(...answer.failed);
          } catch (error) {
            if (firstError === undefined) firstError = error;
            result.failed.push(...chunk.map((id) => ({ id, reason: "error" as const })));
          }
        }
        if (!answered) throw firstError;
        const removed = new Set(result.succeeded);

        if (action === "delete" || action === "archive") {
          const { openCvIds, closeCvTab } = useCvViewStore.getState();
          openCvIds.filter((id) => removed.has(id)).forEach((id) => closeCvTab(id));
          const { activeDocument, clearActiveDocument } = useActiveDocumentStore.getState();
          if (activeDocument?.type === "cv" && removed.has(activeDocument.id)) clearActiveDocument();
        }
        if (action === "delete") {
          const { selectedCvId, setSelectedCv } = useCVManagementStore.getState();
          if (selectedCvId && removed.has(selectedCvId)) setSelectedCv(null);
        }

        void mutate(isCvListKey);
        // A deleted CV's applications stay, without a CV.
        if (action === "delete") void mutate(isApplicationsKey);

        const severity = result.failed.length === 0 ? "success" : result.succeeded.length > 0 ? "warning" : "error";
        showSnackbar(bulkSummary(action, ids.length, result), severity);
        onSucceeded?.(result.succeeded);
        return result;
      } catch (_error) {
        showSnackbar(FAILED[action], "error");
        return null;
      } finally {
        setInFlight((count) => count - 1);
      }
    },
    [apiClient, mutate, showSnackbar, onSucceeded]
  );

  return { run, running: inFlight > 0 };
}
