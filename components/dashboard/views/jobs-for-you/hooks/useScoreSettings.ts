import { useCallback, useRef } from "react";
import useSWR from "swr";
import { JOBS_DASHBOARD_API, getScoreSettings, putScoreSettings } from "@/lib/api/jobs";
import type { PutScoreSettingsRequest, PutScoreSettingsResponse, ScoreSettings } from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/score-settings`. */
export const SCORE_SETTINGS_KEY = `${JOBS_DASHBOARD_API}/score-settings`;

const toSettings = ({ cancelledRunIds: _cancelled, ...settings }: PutScoreSettingsResponse): ScoreSettings => settings;

/**
 * The user's auto-score settings (on or off, and the limit per search).
 * `save` shows the change at once, then stores the server's answer; only
 * the latest save's answer is kept, and a failed latest save reads the
 * settings again before it rejects. Not revalidated on focus: only this
 * page changes them.
 */
export function useScoreSettings() {
  const { data, error, isLoading, mutate } = useSWR<ScoreSettings>(SCORE_SETTINGS_KEY, () => getScoreSettings(), {
    revalidateOnFocus: false,
  });
  const latestRef = useRef(0);

  const save = useCallback(
    async (patch: PutScoreSettingsRequest): Promise<PutScoreSettingsResponse> => {
      const seq = latestRef.current + 1;
      latestRef.current = seq;
      await mutate((current) => current && { ...current, ...patch }, { revalidate: false });
      try {
        const saved = await putScoreSettings(patch);
        if (seq === latestRef.current) await mutate(toSettings(saved), { revalidate: false });
        return saved;
      } catch (err) {
        if (seq === latestRef.current) await mutate().catch(() => undefined);
        throw err;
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
