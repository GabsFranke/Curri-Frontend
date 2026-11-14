import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSnackbar } from "@/hooks/useSnackbar";
import type { FeedItem, JobState } from "@/types/jobs.types";

/** Where a job's "Did you apply?" panel shows: over its card, or inline in the drawer. */
export type ApplyPlacement = "card" | "drawer";

/** The "Did you apply?" question of one job, shared by its card and the drawer. */
interface ApplyQuestion {
  /** Where its panel shows; null while it is closed. */
  open: ApplyPlacement | null;
  /** The job as it was when its panel last opened (named once its card has left the list). */
  item: FeedItem | null;
  /**
   * The CV the application was recorded with ("" without one), null until it
   * is: a retry, also after a close, only marks the job applied.
   */
  trackedCvId: string | null;
  /**
   * Marked applied: a panel of this job says so instead of asking, at either
   * placement, until the job's card reports `appliedAt` (the list may answer
   * with the old state for a while).
   */
  applied: boolean;
  /** A panel's "Yes, I applied" is running: a panel at the other placement waits for its result. */
  pending: boolean;
}

const CLOSED: ApplyQuestion = { open: null, item: null, trackedCvId: null, applied: false, pending: false };

/** What `ApplyPanel` needs from the question it shows. */
export interface ApplyPanelQuestionProps {
  trackedCvId: string | null;
  /** The job was marked applied (from either placement): the panel confirms instead of asking. */
  applied: boolean;
  /** A "Yes, I applied" of this job runs (in this panel or in one that went away): the panel waits for it. */
  pending: boolean;
  onPendingChange: (pending: boolean) => void;
  onTracked: (cvId: string) => void;
  onCreated: (applicationId: string) => void;
  /** Said in an error snackbar when the panel went away while its request ran. */
  onError: (message: string) => void;
  /** Apply just opened the panel here: it takes focus once. */
  autoFocus: boolean;
  onAutoFocused: () => void;
  onApplied: (item: FeedItem, state: JobState) => void;
  onClose: () => void;
}

export interface UseApplyQuestionsOptions {
  /** The jobs whose cards are on screen; a card panel of any other job closes. */
  items: readonly FeedItem[];
  /** The job the drawer shows (the URL `job` param); a drawer panel of any other job closes. */
  drawerPostingId: string | null;
  /** The server recorded `applied`; `onCard`: the job's card panel was showing when it answered. */
  onApplied: (item: FeedItem, state: JobState, onCard: boolean) => void;
  /**
   * The job was marked applied where its "Marked as applied" could not be
   * seen: the caller says so (with an Undo). `createdApplicationId` is the
   * application that same answer made, null when the job had one already.
   */
  onAppliedUnseen: (item: FeedItem, createdApplicationId: string | null) => void;
}

/**
 * The "Did you apply?" questions of the view, per job and for this visit
 * only. A job's card and the drawer share its question, so an application
 * recorded in one is never recorded again from the other, nor after a
 * close, after the card leaves the screen or after the job is marked not
 * applied. While one panel's request runs, a panel of the same job waits for
 * its result; once the job is marked applied, its panel at either placement
 * confirms instead of asking until its card reports `appliedAt` or the job
 * is marked not applied (`forgetApplied`; the caller also writes the
 * returned state into the feed cache at once). Only the panel just opened
 * (by Apply or "Mark as applied") takes focus. A card panel closes when its
 * card is no longer on screen (another tab, status view, page or filters, or
 * the job left All once applied), and a drawer panel when the drawer shows
 * another job or closes; neither opens again by itself. When "Marked as
 * applied" could not be seen (the request ended with no panel of the job
 * showing, or its card left the list), `onAppliedUnseen` is called; a drawer
 * closed over its confirmation, or a panel at the other placement that
 * confirms it, calls none. When the request fails after its panel went
 * away, an error snackbar says why.
 */
export function useApplyQuestions({ items, drawerPostingId, onApplied, onAppliedUnseen }: UseApplyQuestionsOptions) {
  const [questions, setQuestions] = useState<ReadonlyMap<string, ApplyQuestion>>(() => new Map());
  /** The panel to focus once: the one Apply just opened ("card:<postingId>" or "drawer:<postingId>"). */
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const onAppliedRef = useRef(onApplied);
  onAppliedRef.current = onApplied;
  const onAppliedUnseenRef = useRef(onAppliedUnseen);
  onAppliedUnseenRef.current = onAppliedUnseen;
  const questionsRef = useRef(questions);
  questionsRef.current = questions;
  /** The application each job's latest "Yes, I applied" made, until the answer is undone or marked not applied. */
  const createdApplications = useRef(new Map<string, string>());
  const { showSnackbar } = useSnackbar();

  const update = useCallback(
    (postingId: string, change: (question: ApplyQuestion) => ApplyQuestion) =>
      setQuestions((current) => {
        const next = new Map(current);
        const question = change(current.get(postingId) ?? CLOSED);
        // A closed question is kept only for its recorded application, its applied marker or its running request.
        const forget = question.open === null && question.trackedCvId === null && !question.applied && !question.pending;
        if (forget) next.delete(postingId);
        else next.set(postingId, question);
        return next;
      }),
    []
  );

  const open = useCallback(
    (item: FeedItem, placement: ApplyPlacement) => {
      update(item.postingId, (question) => ({ ...question, open: placement, item }));
      setFocusKey(`${placement}:${item.postingId}`);
    },
    [update]
  );

  const close = useCallback(
    (postingId: string) => update(postingId, (question) => ({ ...question, open: null })),
    [update]
  );

  /**
   * The job was marked not applied: its panels ask again. Its recorded
   * application is remembered, so answering again records no second one;
   * with `deleted` (the answer was undone and its application deleted) it
   * is forgotten and the next answer records a new one.
   */
  const forgetApplied = useCallback(
    (postingId: string, deleted = false) => {
      createdApplications.current.delete(postingId);
      update(postingId, (question) => ({
        ...question,
        open: null,
        applied: false,
        trackedCvId: deleted ? null : question.trackedCvId,
      }));
    },
    [update]
  );

  useEffect(() => {
    const onScreen = new Map(items.map((item) => [item.postingId, item]));
    for (const [postingId, question] of questions) {
      // The card reports the job applied: the marker has done its job. The recorded CV stays,
      // so after "Mark as not applied" a second answer records no second application.
      if (question.open === null) {
        if (question.applied && onScreen.get(postingId)?.state.appliedAt) {
          update(postingId, (current) => ({ ...current, applied: false }));
        }
        continue;
      }
      const shown = question.open === "card" ? onScreen.has(postingId) : drawerPostingId === postingId;
      if (shown) continue;
      // The card left the list under its "Marked as applied" (the user closing the drawer saw it).
      if (question.applied && question.open === "card" && question.item) {
        onAppliedUnseenRef.current(question.item, createdApplications.current.get(postingId) ?? null);
      }
      close(postingId);
    }
  }, [questions, items, drawerPostingId, close, update]);

  return useMemo(() => {
    const isOpen = (postingId: string, placement: ApplyPlacement) => questions.get(postingId)?.open === placement;

    /** The panel props of a job's question at `placement`, or null while its panel does not show there. */
    const panelProps = (item: FeedItem, placement: ApplyPlacement): ApplyPanelQuestionProps | null => {
      const question = questions.get(item.postingId);
      if (question?.open !== placement) return null;
      const key = `${placement}:${item.postingId}`;
      return {
        trackedCvId: question.trackedCvId,
        applied: question.applied,
        pending: question.pending,
        onPendingChange: (pending) => update(item.postingId, (current) => ({ ...current, pending })),
        onTracked: (cvId) => update(item.postingId, (current) => ({ ...current, trackedCvId: cvId })),
        onCreated: (applicationId) => createdApplications.current.set(item.postingId, applicationId),
        onError: (message) => {
          // The panel that would show it is gone (e.g. the drawer closed while the request ran).
          if (questionsRef.current.get(item.postingId)?.open !== placement) showSnackbar(message, "error");
        },
        autoFocus: focusKey === key,
        onAutoFocused: () => setFocusKey((current) => (current === key ? null : current)),
        onApplied: (applied, state) => {
          const openAt = questionsRef.current.get(item.postingId)?.open ?? null;
          // No panel of the job shows any more: nothing on screen says it. A panel at the
          // other placement shows its own confirmation (`applied`).
          if (!openAt) onAppliedUnseenRef.current(applied, createdApplications.current.get(item.postingId) ?? null);
          update(item.postingId, (current) => ({ ...current, applied: true }));
          onAppliedRef.current(applied, state, openAt === "card");
        },
        onClose: () => close(item.postingId),
      };
    };

    return { open, isOpen, panelProps, forgetApplied };
  }, [questions, focusKey, open, close, forgetApplied, update, showSnackbar]);
}
