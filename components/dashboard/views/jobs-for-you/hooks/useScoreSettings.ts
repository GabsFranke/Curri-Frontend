import { useCallback, useRef, useState } from "react";
import useSWR from "swr";
import { JOBS_DASHBOARD_API, getScoreSettings, putScoreSettings } from "@/lib/api/jobs";
import type { PutScoreSettingsRequest, PutScoreSettingsResponse, ScoreSettings } from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/score-settings`. */
export const SCORE_SETTINGS_KEY = `${JOBS_DASHBOARD_API}/score-settings`;

/** Under the search bar when a save that a newer one overtook failed, and nobody said so. */
export const SCORE_SETTINGS_CHECK = "Could not save your auto-score settings. Please check them and try again.";

export interface SaveScoreSettingsOptions {
  /**
   * Shown under the search bar when this save is still the latest and fails
   * (the toggle's). Without it the caller says so itself (the menu does).
   */
  failureMessage?: string;
}

const toSettings = ({ cancelledRunIds: _cancelled, ...settings }: PutScoreSettingsResponse): ScoreSettings => settings;

/**
 * The user's auto-score settings (on or off, and the limit per search).
 * `save` shows the change at once, then sends it after the save before it
 * (one PUT at a time, in order) and stores the server's answer when it is
 * still the latest save. Only the latest save rejects (an earlier one that
 * failed resolves with null); when it fails, the settings go back to the
 * server's last answer at once, so the screen is right even if the read
 * after it fails too. Once every save is done, a failure among them (a
 * timed-out one too: its outcome is unknown) reads the settings again, once.
 *
 * `barError` is the line under the search bar: the latest save's own
 * failure (`failureMessage`), or `SCORE_SETTINGS_CHECK` when only an
 * overtaken save failed. A later save that succeeds clears it, and so does
 * `clearBarError` (a toggle click, the options opening); after that, saves
 * sent before never set it again. Not revalidated on focus: only this page
 * changes the settings.
 */
export function useScoreSettings() {
  /** The settings the server last answered (a read or a save): what a failed save goes back to. */
  const confirmedRef = useRef<ScoreSettings | undefined>(undefined);
  const { data, error, isLoading, mutate } = useSWR<ScoreSettings>(
    SCORE_SETTINGS_KEY,
    async () => {
      const settings = await getScoreSettings();
      confirmedRef.current = settings;
      return settings;
    },
    { revalidateOnFocus: false }
  );
  const latestRef = useRef(0);
  /** The PUTs in order: each waits for the one before. */
  const chainRef = useRef<Promise<unknown>>(Promise.resolve());
  const pendingRef = useRef(0);
  const failedRef = useRef(false);
  /** The latest save failed: it said so itself (under the bar, or in the menu). */
  const latestFailedRef = useRef(false);
  /** An overtaken save failed, with the error generation it was sent in. */
  const unreportedRef = useRef<number | null>(null);

  const [barError, setBarError] = useState<string | null>(null);
  /** Bumped by `clearBarError`: failures of saves sent before stay quiet. */
  const generationRef = useRef(0);
  /** The save the line is about: a later save that succeeds clears it. */
  const errorSeqRef = useRef(0);

  const clearBarError = useCallback(() => {
    generationRef.current += 1;
    setBarError(null);
  }, []);

  const save = useCallback(
    async (
      patch: PutScoreSettingsRequest,
      { failureMessage }: SaveScoreSettingsOptions = {}
    ): Promise<PutScoreSettingsResponse | null> => {
      const seq = latestRef.current + 1;
      latestRef.current = seq;
      const generation = generationRef.current;
      try {
        // Counted inside the try, so `finally` always takes it back.
        pendingRef.current += 1;
        await mutate((current) => current && { ...current, ...patch }, { revalidate: false });
        const request = chainRef.current.then(() => putScoreSettings(patch));
        chainRef.current = request.catch(() => undefined);
        const saved = await request;
        confirmedRef.current = toSettings(saved);
        if (seq === latestRef.current) {
          latestFailedRef.current = false;
          await mutate(toSettings(saved), { revalidate: false });
        }
        if (seq > errorSeqRef.current) setBarError(null);
        return saved;
      } catch (err) {
        failedRef.current = true;
        // A newer save carries the user's latest choice: only its failure is theirs to see.
        if (seq !== latestRef.current) {
          unreportedRef.current = generation;
          return null;
        }
        latestFailedRef.current = true;
        // Back to what the server last said, whatever the read after this does.
        if (confirmedRef.current) await mutate(confirmedRef.current, { revalidate: false });
        if (failureMessage && generation === generationRef.current) {
          errorSeqRef.current = seq;
          setBarError(failureMessage);
        }
        throw err;
      } finally {
        pendingRef.current -= 1;
        if (pendingRef.current === 0 && failedRef.current) {
          failedRef.current = false;
          const unreported = unreportedRef.current;
          unreportedRef.current = null;
          if (unreported !== null && !latestFailedRef.current && unreported === generationRef.current) {
            errorSeqRef.current = latestRef.current;
            setBarError(SCORE_SETTINGS_CHECK);
          }
          await mutate().catch(() => undefined);
        }
      }
    },
    [mutate]
  );

  return {
    settings: data,
    error: error as unknown,
    isLoading,
    save,
    barError,
    clearBarError,
    refresh: () => mutate(),
  };
}
