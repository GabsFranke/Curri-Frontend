import { useLocale, useTranslations } from "next-intl";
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
import { englishCv, type CvText } from "../cv-management/cvText";

/** The key of each action in the `cv.bulk` messages. */
const ACTION_KEYS = {
  delete: "delete",
  archive: "archive",
  restore: "restore",
  favorite: "favorite",
  unfavorite: "unfavorite",
  add_tags: "addTags",
  remove_tags: "removeTags",
} as const satisfies Record<BulkCvAction, string>;

/** The one summary of a bulk action, e.g. "Deleted 10 of 12 CVs. 2 failed." */
export function bulkSummary(
  action: BulkCvAction,
  requested: number,
  { succeeded, failed }: BulkCvActionResponse,
  { t }: CvText = englishCv
): string {
  const done = succeeded.length;
  const key = ACTION_KEYS[action];
  const parts = [failed.length === 0 ? t(`bulk.done.${key}`, { count: done }) : t(`bulk.partial.${key}`, { done, requested })];
  if (failed.length > 0) parts.push(t("bulk.failedCount", { count: failed.length }));
  if (failed.some((row) => row.reason === "tag_limit")) parts.push(t("bulk.tagLimit"));
  return parts.join(" ");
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
  const t = useTranslations("cv");
  const locale = useLocale();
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
        showSnackbar(bulkSummary(action, ids.length, result, { t, locale }), severity);
        onSucceeded?.(result.succeeded);
        return result;
      } catch (_error) {
        showSnackbar(t(`bulk.failed.${ACTION_KEYS[action]}`), "error");
        return null;
      } finally {
        setInFlight((count) => count - 1);
      }
    },
    [apiClient, mutate, showSnackbar, onSucceeded, t, locale]
  );

  return { run, running: inFlight > 0 };
}
