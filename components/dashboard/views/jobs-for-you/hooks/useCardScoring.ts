import { useCallback, useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { scorePosting } from "@/lib/api/jobs";
import {
  PROFILE_EMPTY_MESSAGE,
  getJobsErrorCode,
  getJobsErrorMessage,
  isOutcomeUnknown,
  parseInsufficientFunds,
} from "@/lib/jobs/jobUtils";
import type { FeedItem, FeedResponse, PostingScoreResponse } from "@/types/jobs.types";
import { isFeedKey, revalidateFeeds } from "./useJobsFeed";
import { MATCH_RUN_ACTIVE_KEY } from "./useMatchRuns";
import { isPostingKey } from "./usePostingDetail";

/** Why a job's own Score did not queue it, shown on its card. */
export interface CardScoreError {
  message: string;
  /** Not enough balance: the card offers "Add balance". */
  addBalance: boolean;
  /** The profile is empty (PROFILE_EMPTY): the card offers "Go to my profile". */
  profileLink?: boolean;
}

export const CARD_SCORE_NO_BALANCE = "Not enough balance.";
export const CARD_SCORE_QUEUE_FULL = "Too many waiting. Try again in a few minutes.";

/** The card's text for a failed `POST postings/:postingId/score`; never the server's own text. */
export function toCardScoreError(err: unknown): CardScoreError {
  if (parseInsufficientFunds(err)) return { message: CARD_SCORE_NO_BALANCE, addBalance: true };
  const code = getJobsErrorCode(err);
  if (code === "MATCH_QUEUE_FULL") return { message: CARD_SCORE_QUEUE_FULL, addBalance: false };
  if (code === "PROFILE_EMPTY") return { message: PROFILE_EMPTY_MESSAGE, addBalance: false, profileLink: true };
  return { message: getJobsErrorMessage(err, "Could not score this job. Please try again."), addBalance: false };
}

const withScoring = (item: FeedItem, response: PostingScoreResponse): FeedItem =>
  item.postingId === response.postingId
    ? { ...item, scoring: response.scoring, scoringRunId: response.run.id }
    : item;

export interface UseCardScoringOptions {
  /** The job was queued or is scoring: the caller follows `response.run` (the queue). */
  onQueued?: (response: PostingScoreResponse) => void;
}

const NO_IDS: ReadonlySet<string> = new Set();

/**
 * Scores one job at once from its card or drawer (`POST
 * postings/:postingId/score`, no dialog): several jobs can be sent in a row,
 * one request per job at a time. The answer's queued or scoring state shows
 * on the job in every cached feed page and its detail at once (the feed
 * confirms it); a failure stays on that job until its next try, or until it
 * is queued, scoring or scored another way (`clearResolved`). After an
 * unknown outcome the feeds and the queue are read again, so a job that was
 * queued anyway shows it and its run is followed. After a 422
 * `DESCRIPTION_TOO_SHORT` the feeds and the job's detail are read again, so
 * it offers "Add description".
 */
export function useCardScoring({ onQueued }: UseCardScoringOptions = {}) {
  const { mutate } = useSWRConfig();
  const [requesting, setRequesting] = useState<ReadonlySet<string>>(NO_IDS);
  const [errors, setErrors] = useState<ReadonlyMap<string, CardScoreError>>(() => new Map());
  const requestingRef = useRef(new Set<string>());
  const onQueuedRef = useRef(onQueued);

  useEffect(() => {
    onQueuedRef.current = onQueued;
  }, [onQueued]);

  const setError = useCallback((postingId: string, error: CardScoreError | null) => {
    setErrors((current) => {
      if (!error && !current.has(postingId)) return current;
      const next = new Map(current);
      if (error) next.set(postingId, error);
      else next.delete(postingId);
      return next;
    });
  }, []);

  const score = useCallback(
    async (item: FeedItem): Promise<void> => {
      const { postingId } = item;
      if (requestingRef.current.has(postingId)) return;
      requestingRef.current.add(postingId);
      setRequesting(new Set(requestingRef.current));
      setError(postingId, null);
      try {
        const response = await scorePosting(postingId);
        await Promise.all([
          mutate<FeedResponse>(
            (key) => isFeedKey(key),
            (current) => current && { ...current, items: current.items.map((entry) => withScoring(entry, response)) },
            { revalidate: false }
          ),
          mutate<FeedItem>((key) => isPostingKey(key, postingId), (current) => current && withScoring(current, response), {
            revalidate: false,
          }),
        ]);
        onQueuedRef.current?.(response);
      } catch (err) {
        setError(postingId, toCardScoreError(err));
        if (isOutcomeUnknown(err)) {
          void revalidateFeeds(mutate);
          void mutate(MATCH_RUN_ACTIVE_KEY);
        } else if (getJobsErrorCode(err) === "DESCRIPTION_TOO_SHORT") {
          // No longer scorable (its pasted description was removed elsewhere): the card turns to Add description.
          void revalidateFeeds(mutate);
          void mutate((key) => isPostingKey(key, postingId));
        }
      } finally {
        requestingRef.current.delete(postingId);
        setRequesting(new Set(requestingRef.current));
      }
    },
    [mutate, setError]
  );

  /** Drops the failures of jobs that are queued, scoring or scored since. */
  const clearResolved = useCallback((items: readonly FeedItem[]) => {
    setErrors((current) => {
      const resolved = items.filter(
        (item) => current.has(item.postingId) && (item.match !== null || Boolean(item.scoring))
      );
      if (resolved.length === 0) return current;
      const next = new Map(current);
      for (const item of resolved) next.delete(item.postingId);
      return next;
    });
  }, []);

  return {
    score,
    clearResolved,
    isRequesting: (postingId: string) => requesting.has(postingId),
    errorOf: (postingId: string) => errors.get(postingId) ?? null,
  };
}
