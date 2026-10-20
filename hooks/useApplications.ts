import { useCallback, useRef } from "react";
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

/**
 * The application with a new status and the stage the server will give it:
 * from the stage its current status implies (as the server heals a stage
 * an older release left behind), then the rule for the new status.
 */
const withStatus = <T extends Application>(application: T, status: ApplicationStatus): T => ({
  ...application,
  status,
  stage: nextApplicationStage(status, nextApplicationStage(application.status, application.stage)),
});

/**
 * The user's applications and the calls that change them. `moveApplication`
 * is optimistic and reports its own failure; `create`, `update` and `remove`
 * wait for the server, then write what it saved into the list (and refresh
 * the application's detail, and the CV list when a CV's
 * `application_count` moves) and throw on failure, so the caller can say it
 * where the user is.
 *
 * Every change is written over the list on screen (SWR's functional
 * `mutate`, without its optimistic layer), so changes in flight together
 * each keep the others': two cards moved at once both stay moved, and a
 * failed move puts back only its own card.
 */
export function useApplications() {
  const { mutate: mutateCache } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  /** The latest move of each application: an earlier move's late answer does not undo it. */
  const latestMoves = useRef(new Map<string, number>());
  const moveCount = useRef(0);
  /** Moves the server has not answered yet: a list loaded meanwhile still shows them. */
  const pendingMoves = useRef(new Map<string, ApplicationStatus>());

  const keepPendingMove = useCallback((application: Application) => {
    const status = pendingMoves.current.get(application.id);
    return status && status !== application.status ? withStatus(application, status) : application;
  }, []);

  const { data, error, isLoading, isValidating, mutate } = useSWR<Application[]>(APPLICATIONS_KEY, async () =>
    (await listApplications()).map(keepPendingMove)
  );

  /** Writes a change over the list on screen, without a refetch. */
  const write = useCallback(
    (change: (list: Application[]) => Application[]) => {
      void mutate((list = EMPTY) => change(list), { revalidate: false });
    },
    [mutate]
  );

  /**
   * Sets the status at once in the list and in the open detail (status and
   * stage, as the server will), then saves it and keeps what the server
   * saved, unless a later move of the same card is on its way. On failure
   * the card goes back (if it still shows this move), the list reloads, a
   * snackbar says so, and it resolves to false. Moving to the current
   * status does nothing (true).
   */
  const moveApplication = useCallback(
    async (id: string, status: ApplicationStatus): Promise<boolean> => {
      // The row on screen before the move (the updater runs at once).
      const seen: { before?: Application } = {};
      write((list) => {
        seen.before = list.find((application) => application.id === id);
        return seen.before && seen.before.status !== status
          ? list.map((application) => (application.id === id ? withStatus(application, status) : application))
          : list;
      });
      const { before } = seen;
      if (before?.status === status) return true;

      const move = ++moveCount.current;
      const isLatest = () => latestMoves.current.get(id) === move;
      latestMoves.current.set(id, move);
      pendingMoves.current.set(id, status);
      void mutateCache<ApplicationDetail>(
        applicationKey(id),
        (detail) => (detail ? withStatus(detail, status) : detail),
        { revalidate: false }
      );
      try {
        const saved = await updateApplication(id, { status });
        if (isLatest()) {
          pendingMoves.current.delete(id);
          write((list) => list.map((application) => (application.id === id ? saved : application)));
        }
        return true;
      } catch (_error) {
        if (isLatest()) {
          pendingMoves.current.delete(id);
          if (before) {
            write((list) =>
              list.map((application) =>
                application.id === id && application.status === status
                  ? { ...application, status: before.status, stage: before.stage }
                  : application
              )
            );
          }
          void mutate();
        }
        const company = before?.company_name ?? "the application";
        showSnackbar(`Could not move ${company} to ${APPLICATION_STATUS_LABELS[status]}. Please try again.`, "error");
        return false;
      } finally {
        // The detail gets the new event, or its old status back.
        void mutateCache(applicationKey(id));
      }
    },
    [mutate, mutateCache, showSnackbar, write]
  );

  /** Adds an application (with `cv_id`, sent with that CV). */
  const create = useCallback(
    async (request: CreateApplicationRequest): Promise<Application> => {
      const created = await createApplication(request);
      write((list) => [created, ...list.filter((application) => application.id !== created.id)]);
      if (request.cv_id) void mutateCache(isCvListKey);
      return created;
    },
    [mutateCache, write]
  );

  /** Saves fields (a status too, though `moveApplication` is the quick way); `cv_id` moves it to another CV or none. */
  const update = useCallback(
    async (id: string, request: UpdateApplicationRequest): Promise<Application> => {
      const saved = await updateApplication(id, request);
      // A move of this card still on its way keeps its status on screen.
      write((list) => list.map((application) => (application.id === id ? keepPendingMove(saved) : application)));
      void mutateCache(applicationKey(id));
      if (request.cv_id !== undefined) void mutateCache(isCvListKey);
      return saved;
    },
    [keepPendingMove, mutateCache, write]
  );

  const remove = useCallback(
    async (id: string): Promise<void> => {
      await deleteApplication(id);
      const seen: { removed?: Application } = {};
      write((list) => {
        seen.removed = list.find((application) => application.id === id);
        return list.filter((application) => application.id !== id);
      });
      pendingMoves.current.delete(id);
      // Its detail is gone too: nothing shows it again from the cache.
      void mutateCache(applicationKey(id), undefined, { revalidate: false });
      // undefined: not in the list on screen, so maybe with a CV.
      if (seen.removed?.cv_metadata_id !== null) void mutateCache(isCvListKey);
    },
    [mutateCache, write]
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
