import { useCallback } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  APPLICATIONS_API,
  createApplication,
  deleteApplication,
  listApplications,
  updateApplication,
  type Application,
  type ApplicationDetail,
  type CreateApplicationRequest,
  type UpdateApplicationRequest,
} from "@/lib/api/applications";
import { nextApplicationStage } from "@/lib/applications/applicationStage";
import { APPLICATION_STATUS_LABELS } from "@/components/dashboard/applications/applicationStatus";
import type { ApplicationStatus } from "@/components/dashboard/cv-management/types";
import { isCvListKey } from "@/hooks/useCvList";
import { useSnackbar } from "@/hooks/useSnackbar";

/** SWR key of the user's applications (`GET /applications`). */
export const APPLICATIONS_KEY = APPLICATIONS_API;

/** SWR key of one application with its events (`GET /applications/:id`, `useApplication`). */
export const applicationKey = (id: string) => `${APPLICATIONS_API}/${id}`;

/**
 * The list and every application's detail. Revalidate them with
 * `mutate(isApplicationsKey)` and no data argument, e.g. after a CV is
 * deleted (its applications lose their CV).
 */
export const isApplicationsKey = (key: unknown): boolean =>
  typeof key === "string" &&
  (key === APPLICATIONS_KEY || key.startsWith(`${APPLICATIONS_KEY}/`));

const EMPTY: Application[] = [];

const withStatus = <T extends Application>(application: T, status: ApplicationStatus): T => ({
  ...application,
  status,
  stage: nextApplicationStage(status, application.stage),
});

/**
 * The user's applications and the calls that change them. `moveApplication`
 * is optimistic and reports its own failure; `create`, `update` and `remove`
 * wait for the server, refresh what changed (the list, the application's
 * detail, the CV list when a CV's `application_count` moves) and throw on
 * failure, so the caller can say it where the user is.
 */
export function useApplications() {
  const { mutate: mutateCache } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  const { data, error, isLoading, isValidating, mutate } = useSWR<Application[]>(
    APPLICATIONS_KEY,
    () => listApplications()
  );

  /**
   * Sets the status at once in the list and in the open detail (status and
   * stage, as the server will), then saves it. On failure both roll back, a
   * snackbar says so, and it resolves to false. Moving to the current status
   * does nothing (true).
   */
  const moveApplication = useCallback(
    async (id: string, status: ApplicationStatus): Promise<boolean> => {
      const current = data?.find((application) => application.id === id);
      if (current?.status === status) return true;

      void mutateCache<ApplicationDetail>(
        applicationKey(id),
        (detail) => (detail ? withStatus(detail, status) : detail),
        { revalidate: false }
      );
      try {
        await mutate(
          async (list = EMPTY) => {
            const saved = await updateApplication(id, { status });
            return list.map((application) => (application.id === id ? saved : application));
          },
          {
            optimisticData: (list = EMPTY) =>
              list.map((application) => (application.id === id ? withStatus(application, status) : application)),
            rollbackOnError: true,
            revalidate: false,
          }
        );
        return true;
      } catch (_error) {
        const company = current?.company_name ?? "the application";
        showSnackbar(`Could not move ${company} to ${APPLICATION_STATUS_LABELS[status]}. Please try again.`, "error");
        return false;
      } finally {
        // The detail gets the new event, or its old status back.
        void mutateCache(applicationKey(id));
      }
    },
    [data, mutate, mutateCache, showSnackbar]
  );

  /** Adds an application (with `cv_id`, sent with that CV). */
  const create = useCallback(
    async (request: CreateApplicationRequest): Promise<Application> => {
      const created = await createApplication(request);
      await mutate((list = EMPTY) => [created, ...list.filter((application) => application.id !== created.id)]);
      if (request.cv_id) void mutateCache(isCvListKey);
      return created;
    },
    [mutate, mutateCache]
  );

  /** Saves fields (a status too, though `moveApplication` is the quick way); `cv_id` moves it to another CV or none. */
  const update = useCallback(
    async (id: string, request: UpdateApplicationRequest): Promise<Application> => {
      const saved = await updateApplication(id, request);
      await mutate((list = EMPTY) => list.map((application) => (application.id === id ? saved : application)));
      void mutateCache(applicationKey(id));
      if (request.cv_id !== undefined) void mutateCache(isCvListKey);
      return saved;
    },
    [mutate, mutateCache]
  );

  const remove = useCallback(
    async (id: string): Promise<void> => {
      // undefined: not in the list on screen, so maybe with a CV.
      const cvId = data?.find((application) => application.id === id)?.cv_metadata_id;
      await deleteApplication(id);
      await mutate((list = EMPTY) => list.filter((application) => application.id !== id));
      if (cvId !== null) void mutateCache(isCvListKey);
    },
    [data, mutate, mutateCache]
  );

  return {
    applications: data ?? EMPTY,
    error: error as unknown,
    isLoading,
    /** A refetch runs (the list on screen is the previous one). */
    isValidating,
    moveApplication,
    create,
    update,
    remove,
    refresh: () => mutate(),
  };
}
