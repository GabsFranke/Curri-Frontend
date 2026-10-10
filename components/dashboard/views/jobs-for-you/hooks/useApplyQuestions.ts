import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FeedItem, JobState } from "@/types/jobs.types";

/** Where a job's "Did you apply?" panel shows: over its card, or inline in the drawer. */
export type ApplyPlacement = "card" | "drawer";

/** The "Did you apply?" question of one job, shared by its card and the drawer. */
interface ApplyQuestion {
  /** Where its panel shows; null while it is closed. */
  open: ApplyPlacement | null;
  /** The CV the application was recorded on: a retry, also after a close, only marks the job applied. */
  trackedCvId: string | null;
}

const CLOSED: ApplyQuestion = { open: null, trackedCvId: null };

/** What `ApplyPanel` needs from the question it shows. */
export interface ApplyPanelQuestionProps {
  trackedCvId: string | null;
  onTracked: (cvId: string) => void;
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
  /** The server recorded `applied`. */
  onApplied: (item: FeedItem, state: JobState) => void;
}

/**
 * The "Did you apply?" questions of the view, per job and for this visit
 * only. A job's card and the drawer share its question, so a CV application
 * recorded in one is never recorded again from the other, nor after a
 * close or after the card leaves the screen. Only the panel Apply just
 * opened takes focus. A card panel closes when its card is no longer on
 * screen (another tab, status view, page or filters), and a drawer panel
 * when the drawer shows another job or closes; neither opens again by itself.
 */
export function useApplyQuestions({ items, drawerPostingId, onApplied }: UseApplyQuestionsOptions) {
  const [questions, setQuestions] = useState<ReadonlyMap<string, ApplyQuestion>>(() => new Map());
  /** The panel to focus once: the one Apply just opened ("card:<postingId>" or "drawer:<postingId>"). */
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const onAppliedRef = useRef(onApplied);
  onAppliedRef.current = onApplied;

  const update = useCallback(
    (postingId: string, change: (question: ApplyQuestion) => ApplyQuestion) =>
      setQuestions((current) => {
        const next = new Map(current);
        const question = change(current.get(postingId) ?? CLOSED);
        // A closed question is kept only for its recorded application.
        if (question.open === null && question.trackedCvId === null) next.delete(postingId);
        else next.set(postingId, question);
        return next;
      }),
    []
  );

  const open = useCallback(
    (item: FeedItem, placement: ApplyPlacement) => {
      update(item.postingId, (question) => ({ ...question, open: placement }));
      setFocusKey(`${placement}:${item.postingId}`);
    },
    [update]
  );

  const close = useCallback(
    (postingId: string) => update(postingId, (question) => ({ ...question, open: null })),
    [update]
  );

  useEffect(() => {
    const onScreen = new Set(items.map((item) => item.postingId));
    for (const [postingId, question] of questions) {
      const shown = question.open === "card" ? onScreen.has(postingId) : drawerPostingId === postingId;
      if (question.open !== null && !shown) close(postingId);
    }
  }, [questions, items, drawerPostingId, close]);

  return useMemo(() => {
    const isOpen = (postingId: string, placement: ApplyPlacement) => questions.get(postingId)?.open === placement;

    /** The panel props of a job's question at `placement`, or null while its panel does not show there. */
    const panelProps = (item: FeedItem, placement: ApplyPlacement): ApplyPanelQuestionProps | null => {
      const question = questions.get(item.postingId);
      if (question?.open !== placement) return null;
      const key = `${placement}:${item.postingId}`;
      return {
        trackedCvId: question.trackedCvId,
        onTracked: (cvId) => update(item.postingId, (current) => ({ ...current, trackedCvId: cvId })),
        autoFocus: focusKey === key,
        onAutoFocused: () => setFocusKey((current) => (current === key ? null : current)),
        // Marked applied: the recorded application no longer matters.
        onApplied: (applied, state) => {
          update(item.postingId, (current) => ({ ...current, trackedCvId: null }));
          onAppliedRef.current(applied, state);
        },
        onClose: () => close(item.postingId),
      };
    };

    return { open, isOpen, panelProps };
  }, [questions, focusKey, open, close, update]);
}
