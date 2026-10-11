import { useCallback, useRef, useState } from "react";
import useSWR from "swr";
import { JOBS_DASHBOARD_API, getScoreSettings, putScoreSettings } from "@/lib/api/jobs";
import type { PutScoreSettingsRequest, PutScoreSettingsResponse, ScoreSettings } from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/score-settings`. */
export const SCORE_SETTINGS_KEY = `${JOBS_DASHBOARD_API}/score-settings`;

/** A failed save that carried only the on or off. */
export const AUTO_SCORE_TOGGLE_FAILED = "Could not change auto-score. Please try again.";

/** A failed save that carried the limit. */
export const SCORE_SETTINGS_CHECK = "Could not save your auto-score settings. Please check them and try again.";

type Field = keyof PutScoreSettingsRequest;

/** The fields a save carries, read from its keys only. */
const fieldsOf = (patch: PutScoreSettingsRequest): Field[] =>
  Object.keys(patch).filter((key): key is Field => key === "autoScore" || key === "limitCents");

interface SaveFailure {
  message: string;
  /** What the failed save carried: a later save of the same fields that goes through clears it. */
  fields: Field[];
  seq: number;
}

const toSettings = ({ cancelledRunIds: _cancelled, ...settings }: PutScoreSettingsResponse): ScoreSettings => settings;

/**
 * The user's auto-score settings (on or off, and the limit per search).
 *
 * `save` shows the change at once, then sends it after the save before it
 * (one PUT at a time, in order) and stores the server's answer when it is
 * still the latest save. It settles as soon as its PUT answers: only the
 * latest save rejects (an earlier one that failed resolves with null), and
 * when it fails the settings go back to the server's last applied answer at
 * once. Once every save is done, a failure among them (a timed-out one too:
 * its outcome is unknown) reads the settings again, once, in the
 * background.
 *
 * `saveError` says a failed save, unless a later save of the same fields
 * was sent after it, or a toggle click is still waiting in its pause
 * (`setToggleWaiting`): that later intent settles it, and the settings shown
 * are the truth. A failure that carried the limit reads
 * `SCORE_SETTINGS_CHECK`, one that carried only the on or off
 * `AUTO_SCORE_TOGGLE_FAILED`. A later save of the same fields that goes
 * through clears it, and so does `clearSaveError` (a toggle click, the
 * options opening). Not revalidated on focus: only this page changes the
 * settings.
 */
export function useScoreSettings() {
  /** The settings the server last answered and the page applied: what a failed save goes back to. */
  const confirmedRef = useRef<ScoreSettings | undefined>(undefined);
  const { data, error, isLoading, mutate } = useSWR<ScoreSettings>(SCORE_SETTINGS_KEY, () => getScoreSettings(), {
    revalidateOnFocus: false,
    // Only a read SWR applied: one it dropped (overtaken by a save) is stale.
    onSuccess: (settings) => {
      confirmedRef.current = settings;
    },
  });
  const latestRef = useRef(0);
  /** The PUTs in order: each waits for the one before. */
  const chainRef = useRef<Promise<unknown>>(Promise.resolve());
  const pendingRef = useRef(0);
  const failedRef = useRef(false);
  /** The latest save that carried each field. */
  const sentRef = useRef<Partial<Record<Field, number>>>({});
  /** A toggle click waits in its pause: it settles any failed on or off before it. */
  const toggleWaitingRef = useRef(false);
  const [failure, setFailure] = useState<SaveFailure | null>(null);

  const clearSaveError = useCallback(() => setFailure(null), []);
  const setToggleWaiting = useCallback((waiting: boolean) => {
    toggleWaitingRef.current = waiting;
  }, []);

  const save = useCallback(
    async (patch: PutScoreSettingsRequest): Promise<PutScoreSettingsResponse | null> => {
      const seq = latestRef.current + 1;
      latestRef.current = seq;
      const fields = fieldsOf(patch);
      for (const field of fields) sentRef.current[field] = seq;
      try {
        // Counted inside the try, so `finally` always takes it back.
        pendingRef.current += 1;
        await mutate((current) => current && { ...current, ...patch }, { revalidate: false });
        const request = chainRef.current.then(() => putScoreSettings(patch));
        chainRef.current = request.catch(() => undefined);
        const saved = await request;
        confirmedRef.current = toSettings(saved);
        if (seq === latestRef.current) await mutate(toSettings(saved), { revalidate: false });
        // A later save of what failed went through.
        setFailure((current) =>
          current && seq > current.seq && current.fields.every((field) => fields.includes(field)) ? null : current
        );
        return saved;
      } catch (err) {
        failedRef.current = true;
        const latest = seq === latestRef.current;
        // Back to what the server last said, whatever the read after this does.
        if (latest && confirmedRef.current) await mutate(confirmedRef.current, { revalidate: false });
        const settled = fields.every(
          (field) => (sentRef.current[field] ?? 0) > seq || (field === "autoScore" && toggleWaitingRef.current)
        );
        if (!settled) {
          setFailure({
            message: fields.includes("limitCents") ? SCORE_SETTINGS_CHECK : AUTO_SCORE_TOGGLE_FAILED,
            fields,
            seq,
          });
        }
        if (latest) throw err;
        return null;
      } finally {
        pendingRef.current -= 1;
        if (pendingRef.current === 0 && failedRef.current) {
          failedRef.current = false;
          // In the background: the save has settled already.
          void mutate().catch(() => undefined);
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
    saveError: failure?.message ?? null,
    clearSaveError,
    setToggleWaiting,
    refresh: () => mutate(),
  };
}
