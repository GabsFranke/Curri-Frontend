import { useCallback, useRef } from "react";
import useSWR from "swr";
import { JOBS_DASHBOARD_API, getScoreSettings, putScoreSettings } from "@/lib/api/jobs";
import type { PutScoreSettingsRequest, PutScoreSettingsResponse, ScoreSettings } from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/score-settings`. */
export const SCORE_SETTINGS_KEY = `${JOBS_DASHBOARD_API}/score-settings`;

const toSettings = ({ cancelledRunIds: _cancelled, ...settings }: PutScoreSettingsResponse): ScoreSettings => settings;

/**
 * The user's auto-score settings (on or off, and the limit per search).
 * `save` shows the change at once, then sends it after the save before it
 * (one PUT at a time, in order) and stores the server's answer when it is
 * still the latest save. Only the latest save rejects (an earlier one that
 * failed resolves with null); once every save is done, a failure among them
 * (a timed-out one too: its outcome is unknown) reads the settings again,
 * once. Not revalidated on focus: only this page changes them.
 */
export function useScoreSettings() {
  const { data, error, isLoading, mutate } = useSWR<ScoreSettings>(SCORE_SETTINGS_KEY, () => getScoreSettings(), {
    revalidateOnFocus: false,
  });
  const latestRef = useRef(0);
  /** The PUTs in order: each waits for the one before. */
  const chainRef = useRef<Promise<unknown>>(Promise.resolve());
  const pendingRef = useRef(0);
  const failedRef = useRef(false);

  const save = useCallback(
    async (patch: PutScoreSettingsRequest): Promise<PutScoreSettingsResponse | null> => {
      const seq = latestRef.current + 1;
      latestRef.current = seq;
      try {
        // Counted inside the try, so `finally` always takes it back.
        pendingRef.current += 1;
        await mutate((current) => current && { ...current, ...patch }, { revalidate: false });
        const request = chainRef.current.then(() => putScoreSettings(patch));
        chainRef.current = request.catch(() => undefined);
        const saved = await request;
        if (seq === latestRef.current) await mutate(toSettings(saved), { revalidate: false });
        return saved;
      } catch (err) {
        failedRef.current = true;
        // A newer save carries the user's latest choice: only its failure is theirs to see.
        if (seq === latestRef.current) throw err;
        return null;
      } finally {
        pendingRef.current -= 1;
        if (pendingRef.current === 0 && failedRef.current) {
          failedRef.current = false;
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
    refresh: () => mutate(),
  };
}
