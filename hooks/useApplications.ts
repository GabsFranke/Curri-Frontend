import { useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { format } from "date-fns";
import {
  APPLICATIONS_API,
  bulkApplications,
  createApplication,
  deleteApplication,
  listApplications,
  updateApplication,
  type Application,
  type ApplicationCv,
  type ApplicationDetail,
  type BulkApplicationsRequest,
  type BulkApplicationsResponse,
  type CreateApplicationRequest,
  type SavedJob,
  type UpdateApplicationRequest,
} from "@/lib/api/applications";
import { nextApplicationStage } from "@/lib/applications/applicationStage";
import { statusLabel } from "@/components/dashboard/applications/applicationStatus";
import type { ApplicationStatus } from "@/components/dashboard/cv-management/types";
import { isCvListKey } from "@/hooks/useCvList";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";
import { revalidateJobMarks } from "@/components/dashboard/views/jobs-for-you/hooks/useJobsFeed";
import { useSnackbar } from "@/hooks/useSnackbar";

/** SWR key of the user's applications (`GET /applications`). */
export const APPLICATIONS_KEY = APPLICATIONS_API;

/** SWR key of one application with its events (`GET /applications/:id`, `useApplication`). */
export const applicationKey = (id: string) => `${APPLICATIONS_API}/${id}`;

/**
 * The list, every application's detail and the saved jobs
 * (`SAVED_JOBS_KEY`). Revalidate them with `mutate(isApplicationsKey)` and
 * no data argument, e.g. after a CV is deleted (its applications lose their
 * CV, a saved job its tailored CV).
 */
export const isApplicationsKey = (key: unknown): boolean =>
  typeof key === "string" &&
  (key === APPLICATIONS_KEY || key.startsWith(`${APPLICATIONS_KEY}/`));

const EMPTY: Application[] = [];
const NO_PENDING: readonly PendingApplication[] = [];

/** The most ids one `POST /applications/bulk` takes. */
export const BULK_LIMIT = 100;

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

/** The later of two copies of one application (by `updated_at`; the given one on a tie). */
const newer = (current: Application, saved: Application) =>
  Date.parse(saved.updated_at) >= Date.parse(current.updated_at) ? saved : current;

/**
 * A saved job on its way to becoming an application (`applyFromSaved`):
 * what its card shows in its new column until the server answers.
 */
export type PendingApplication = Pick<
  Application,
  "company_name" | "job_title" | "application_date" | "status" | "stage" | "follow_up_date" | "cv"
> & { posting_id: string };

/** One card's moves while any of them is on its way. */
interface CardMoves {
  /** The card as the server last saved it (unknown when it was not on screen): where a failed move takes it back. */
  confirmed: Application | undefined;
  /** The card's saves, one after another in the order they were asked. */
  queue: Promise<unknown>;
  /** The latest move asked, and its status: on screen until the server answers. */
  latest: number;
  status: ApplicationStatus;
  /** The card was deleted meanwhile: its moves end quietly. */
  removed: boolean;
}

/**
 * The user's applications and the calls that change them. `moveApplication`
 * and `applyFromSaved` are optimistic and report their own failure;
 * `create`, `update`, `remove` and `bulk` wait for the server, then write
 * what it saved into the list (and refresh the application's detail, the
 * CV list when a CV's `application_count` moves, and the saved jobs when an
 * application of a posting comes or goes, with Jobs For You's view of that
 * job) and throw on failure, so the caller can say it where the user is.
 *
 * Every change is written over the list on screen (SWR's functional
 * `mutate`, without its optimistic layer), so changes in flight together
 * each keep the others'. Before the list first loads nothing is written:
 * the list loads again instead, with the change in it.
 */
export function useApplications() {
  const { cache, mutate: mutateCache } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  const t = useTranslations("app.applications");
  // Read when a move fails, not a dependency: the callbacks below keep their identity.
  const tRef = useRef(t);
  tRef.current = t;
  /** The moves of each card that has one on its way. */
  const cardMoves = useRef(new Map<string, CardMoves>());
  const moveCount = useRef(0);
  /** Saved jobs being made applications, in the order they were dropped. */
  const [fromSaved, setFromSaved] = useState<readonly PendingApplication[]>([]);

  /** A card with a move on its way keeps that move's status, also in a list loaded meanwhile. */
  const keepPendingMove = useCallback((application: Application) => {
    const status = cardMoves.current.get(application.id)?.status;
    return status && status !== application.status ? withStatus(application, status) : application;
  }, []);

  const { data, error, isLoading, isValidating, mutate } = useSWR<Application[]>(APPLICATIONS_KEY, async () =>
    (await listApplications()).map((row) => {
      // A failed move of the card goes back to the row as loaded, unless the move's own answer is newer.
      const moves = cardMoves.current.get(row.id);
      if (moves) moves.confirmed = moves.confirmed ? newer(moves.confirmed, row) : row;
      return keepPendingMove(row);
    })
  );

  /** Writes a change over the list on screen, without a refetch; with no list yet, loads it again instead. */
  const write = useCallback(
    (change: (list: Application[]) => Application[]) => {
      void mutate((list) => (list ? change(list) : list), { revalidate: (list) => list === undefined });
    },
    [mutate]
  );

  /**
   * Sets the status at once in the list and in the open detail (status and
   * stage, as the server will), then saves it. The saves of one card go one
   * after another, in the order they were asked, so the server ends where
   * the board does; the server's row shows once the latest one is saved.
   * When a save fails and it is the card's latest move, the card goes back
   * to the row the server last saved or listed (if it still shows this
   * move), or the list loads again when no row of it was known (moved
   * before the list loaded); a snackbar says so and it resolves to false
   * (quietly when the card was deleted meanwhile). Moving to the status it
   * shows does nothing (true).
   */
  const moveApplication = useCallback(
    async (id: string, status: ApplicationStatus): Promise<boolean> => {
      const onScreen = (cache.get(APPLICATIONS_KEY)?.data as Application[] | undefined)?.find(
        (application) => application.id === id
      );
      if (onScreen?.status === status) return true;

      let moves = cardMoves.current.get(id);
      if (!moves) {
        moves = { confirmed: onScreen, queue: Promise.resolve(), latest: 0, status, removed: false };
        cardMoves.current.set(id, moves);
      }
      const card = moves;
      const move = ++moveCount.current;
      card.latest = move;
      card.status = status;
      write((list) => list.map((application) => (application.id === id ? withStatus(application, status) : application)));
      void mutateCache<ApplicationDetail>(
        applicationKey(id),
        (detail) => (detail ? withStatus(detail, status) : detail),
        { revalidate: false }
      );

      const save = card.queue.then(() => updateApplication(id, { status }));
      card.queue = save.catch(() => undefined);
      try {
        const saved = await save;
        const confirmed = card.confirmed ? newer(card.confirmed, saved) : saved;
        card.confirmed = confirmed;
        if (card.latest === move && !card.removed) {
          // The latest row the server saved: this answer, or a bulk move it saved after it.
          write((list) => list.map((application) => (application.id === id ? newer(application, confirmed) : application)));
        }
        return true;
      } catch (_error) {
        if (card.removed) return false;
        const back = card.confirmed;
        if (card.latest === move && back) {
          write((list) =>
            list.map((application) =>
              application.id === id && application.status === status
                ? { ...application, status: back.status, stage: back.stage }
                : application
            )
          );
        } else if (card.latest === move) {
          // No row of the card is known: the list as the server has it.
          void mutate();
        }
        const company = onScreen?.company_name ?? back?.company_name;
        const target = statusLabel(status, tRef.current);
        showSnackbar(
          company ? tRef.current("hook.moveFailed", { company, status: target }) : tRef.current("hook.moveFailedUnnamed", { status: target }),
          "error"
        );
        return false;
      } finally {
        // The latest move settled last (the saves are in order): nothing of this card is on its way.
        if (card.latest === move && cardMoves.current.get(id) === card) cardMoves.current.delete(id);
        // The detail gets the new event, or its old status back.
        if (!card.removed) void mutateCache(applicationKey(id));
      }
    },
    [cache, mutate, mutateCache, showSnackbar, write]
  );

  /**
   * Adds an application (with `cv_id`, sent with that CV; with `posting_id`,
   * made from that saved job). For a posting that already has one, the
   * server answers with it: the newer copy of it stays, and a move of it on
   * its way keeps its status. A posting's application that failed loads the
   * list again (the server may have made it).
   */
  const create = useCallback(
    async (request: CreateApplicationRequest): Promise<Application> => {
      const postingId = request.posting_id;
      let created: Application;
      try {
        created = (await createApplication(request)).application;
      } catch (error) {
        if (postingId) void mutate();
        throw error;
      } finally {
        if (postingId) {
          // The job leaves the saved jobs and is applied to, or a failure may say the posting or its CV is gone.
          void mutateCache(SAVED_JOBS_KEY);
          revalidateJobMarks(mutateCache, [postingId]);
        }
      }
      const moves = cardMoves.current.get(created.id);
      if (moves) moves.confirmed = moves.confirmed ? newer(moves.confirmed, created) : created;
      write((list) =>
        list.some((application) => application.id === created.id)
          ? list.map((application) =>
              application.id === created.id ? keepPendingMove(newer(application, created)) : application
            )
          : [created, ...list]
      );
      if (request.cv_id) void mutateCache(isCvListKey);
      return created;
    },
    [keepPendingMove, mutate, mutateCache, write]
  );

  /**
   * Makes a saved job an application with `status`, applied today and sent
   * with the CV tailored for the job (if any; `tailoredCv` is that CV with
   * its name, for its card). Its card shows in the new column at once
   * (`pending`) until the server answers; then the server's application
   * takes its place (one the posting already had is moved to `status`, so
   * it ends where it was dropped). When it fails the job goes back to the
   * saved jobs, a snackbar says so and it resolves to false.
   */
  const applyFromSaved = useCallback(
    async (job: SavedJob, status: ApplicationStatus, tailoredCv: ApplicationCv | null = null): Promise<boolean> => {
      // Today, as a calendar day: the board shows the day an application names.
      const today = format(new Date(), "yyyy-MM-dd");
      const card: PendingApplication = {
        posting_id: job.posting_id,
        company_name: job.company || tRef.current("saved.unknownCompany"),
        job_title: job.title || null,
        application_date: today,
        status,
        stage: nextApplicationStage(status, "APPLIED"),
        follow_up_date: null,
        cv: job.tailored_cv_id && tailoredCv?.id === job.tailored_cv_id ? tailoredCv : null,
      };
      setFromSaved((cards) => [...cards.filter((other) => other.posting_id !== job.posting_id), card]);
      let created: Application;
      try {
        created = await create({
          posting_id: job.posting_id,
          status,
          application_date: today,
          cv_id: job.tailored_cv_id ?? undefined,
        });
      } catch (_error) {
        showSnackbar(tRef.current("hook.moveFailed", { company: card.company_name, status: statusLabel(status, tRef.current) }), "error");
        return false;
      } finally {
        setFromSaved((cards) => cards.filter((other) => other !== card));
      }
      if (created.status !== status) return moveApplication(created.id, status);
      return true;
    },
    [create, moveApplication, showSnackbar]
  );

  /** Saves fields (a status too, though `moveApplication` is the quick way); `cv_id` moves it to another CV or none. */
  const update = useCallback(
    async (id: string, request: UpdateApplicationRequest): Promise<Application> => {
      const saved = await updateApplication(id, request);
      // A move of this card still on its way keeps its status on screen; a newer copy stays.
      write((list) =>
        list.map((application) => (application.id === id ? keepPendingMove(newer(application, saved)) : application))
      );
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
      // Its moves on their way end quietly, and nothing of them is kept.
      const moves = cardMoves.current.get(id);
      if (moves) moves.removed = true;
      cardMoves.current.delete(id);
      // Its detail is gone too: nothing shows it again from the cache.
      void mutateCache(applicationKey(id), undefined, { revalidate: false });
      // undefined: not in the list on screen, so maybe with a CV, or made from a posting (its job is
      // saved again and no longer applied to).
      if (seen.removed?.cv_metadata_id !== null) void mutateCache(isCvListKey);
      const postingId = seen.removed?.posting_id;
      if (postingId !== null) {
        void mutateCache(SAVED_JOBS_KEY);
        revalidateJobMarks(mutateCache, postingId === undefined ? undefined : [postingId]);
      }
    },
    [mutateCache, write]
  );

  /** Writes what one bulk request did over the list on screen (see `bulk`). */
  const writeBulk = useCallback(
    (action: BulkApplicationsRequest["action"], result: BulkApplicationsResponse) => {
      if (action === "move") {
        const saved = new Map(result.applications.map((application) => [application.id, application]));
        for (const [id, row] of saved) {
          const moves = cardMoves.current.get(id);
          if (moves) moves.confirmed = moves.confirmed ? newer(moves.confirmed, row) : row;
        }
        write((list) =>
          list.map((application) => {
            const row = saved.get(application.id);
            return row ? keepPendingMove(newer(application, row)) : application;
          })
        );
        // Their details get the new event.
        for (const id of result.succeeded) void mutateCache(applicationKey(id));
        return;
      }
      const deleted = new Set(result.succeeded);
      const removed = new Map<string, Application>();
      write((list) => {
        for (const application of list) if (deleted.has(application.id)) removed.set(application.id, application);
        return list.filter((application) => !deleted.has(application.id));
      });
      for (const id of deleted) {
        const moves = cardMoves.current.get(id);
        if (moves) moves.removed = true;
        cardMoves.current.delete(id);
        void mutateCache(applicationKey(id), undefined, { revalidate: false });
      }
      // One not in the list on screen may have had a CV or a posting too.
      if ([...deleted].some((id) => removed.get(id)?.cv_metadata_id !== null)) void mutateCache(isCvListKey);
      const postingIds = [...deleted].map((id) => removed.get(id)?.posting_id);
      if (postingIds.some((postingId) => postingId !== null)) {
        void mutateCache(SAVED_JOBS_KEY);
        const known = postingIds.filter((postingId): postingId is string => typeof postingId === "string");
        revalidateJobMarks(mutateCache, postingIds.includes(undefined) ? undefined : known);
      }
    },
    [keepPendingMove, mutateCache, write]
  );

  /**
   * Moves or deletes many applications (`POST /applications/bulk`, at most
   * `BULK_LIMIT` ids a request: more go in several, one after another), each
   * on its own on the server. A move writes the rows the server saved; a
   * card with a move of its own still on its way keeps that move on screen,
   * and when that move fails it goes back to the row saved here. A delete
   * drops the deleted ids, ends their moves quietly and forgets their
   * details. Ids the server does not have (deleted elsewhere) make the list
   * load again without them. Resolves to the server's answers together,
   * failed ids included (those of a request that failed with reason
   * `error`); throws when every request failed.
   */
  const bulk = useCallback(
    async (request: BulkApplicationsRequest): Promise<BulkApplicationsResponse> => {
      const answer: BulkApplicationsResponse = { succeeded: [], failed: [], applications: [] };
      let answered = request.ids.length === 0;
      let firstError: unknown;
      for (let start = 0; start < request.ids.length; start += BULK_LIMIT) {
        const ids = request.ids.slice(start, start + BULK_LIMIT);
        try {
          const result = await bulkApplications({ ...request, ids });
          answered = true;
          writeBulk(request.action, result);
          answer.succeeded.push(...result.succeeded);
          answer.failed.push(...result.failed);
          answer.applications.push(...result.applications);
        } catch (error) {
          if (firstError === undefined) firstError = error;
          answer.failed.push(...ids.map((id) => ({ id, reason: "error" as const })));
        }
      }
      if (!answered) throw firstError;
      if (answer.failed.some((failure) => failure.reason === "not_found")) void mutate();
      return answer;
    },
    [mutate, writeBulk]
  );

  // A saved job's card goes once the list has its application (the list may get it first).
  const pending = useMemo(() => {
    if (fromSaved.length === 0) return NO_PENDING;
    const made = new Set(data?.map((application) => application.posting_id));
    return fromSaved.filter((card) => !made.has(card.posting_id));
  }, [data, fromSaved]);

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
    bulk,
    applyFromSaved,
    /** The saved jobs `applyFromSaved` is making applications, as their cards in their new columns. */
    pending,
    refresh: () => mutate(),
  };
}
