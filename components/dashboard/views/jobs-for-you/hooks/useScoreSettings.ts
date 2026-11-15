import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { JOBS_DASHBOARD_API, getScoreSettings, putScoreSettings } from "@/lib/api/jobs";
import type { PutScoreSettingsRequest, PutScoreSettingsResponse, ScoreSettings } from "@/types/jobs.types";
import { englishJobsT, type JobsT } from "../jobsT";

/** SWR key of `GET /dashboard/jobs/score-settings`. */
export const SCORE_SETTINGS_KEY = `${JOBS_DASHBOARD_API}/score-settings`;

/** A failed save that carried only the on or off. */
export const AUTO_SCORE_TOGGLE_FAILED = englishJobsT("autoScore.toggleFailed");

/** A failed save that carried the limit. */
export const SCORE_SETTINGS_CHECK = englishJobsT("autoScore.settingsCheck");

type Field = keyof PutScoreSettingsRequest;

/** The fields a save carries, read from its keys only. */
const fieldsOf = (patch: PutScoreSettingsRequest): Field[] =>
  Object.keys(patch).filter((key): key is Field => key === "autoScore" || key === "limitCents");

/** Each field with a failed save still to say: the save that failed (a later save of it that goes through clears it). */
type Failures = Partial<Record<Field, number>>;

/** What the failures say: the limit's text when the limit is among them. */
const describeFailures = (failures: Failures, t: JobsT): string | null =>
  failures.limitCents !== undefined
    ? t("autoScore.settingsCheck")
    : failures.autoScore !== undefined
      ? t("autoScore.toggleFailed")
      : null;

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
 * `saveError` says the fields of failed saves, unless a later save of the
 * same field was sent after it, or a toggle click is still waiting in its
 * pause (`setToggleWaiting`): that later intent settles it, and the settings
 * shown are the truth. Failures add up, so a failed on or off never hides a
 * failed limit: with the limit among them it reads `SCORE_SETTINGS_CHECK`,
 * else `AUTO_SCORE_TOGGLE_FAILED`. A later save of a field that goes through
 * clears that field, and so does `clearSaveError(field)` (a toggle click
 * clears the on or off); `clearSaveError()` clears them all (the options
 * opening). Not revalidated on focus: only this page changes the settings.
 */
export function useScoreSettings() {
  const t = useTranslations("jobsForYou");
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
  const [failures, setFailures] = useState<Failures>({});

  const clearSaveError = useCallback(
    (field?: Field) =>
      setFailures((current) => {
        if (field === undefined) return Object.keys(current).length > 0 ? {} : current;
        if (current[field] === undefined) return current;
        const { [field]: _cleared, ...rest } = current;
        return rest;
      }),
    []
  );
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
        setFailures((current) => {
          const settled = fields.filter((field) => (current[field] ?? seq) < seq);
          if (settled.length === 0) return current;
          const rest = { ...current };
          for (const field of settled) delete rest[field];
          return rest;
        });
        return saved;
      } catch (err) {
        failedRef.current = true;
        const latest = seq === latestRef.current;
        // Back to what the server last said, whatever the read after this does.
        if (latest && confirmedRef.current) await mutate(confirmedRef.current, { revalidate: false });
        const unsettled = fields.filter(
          (field) => !((sentRef.current[field] ?? 0) > seq || (field === "autoScore" && toggleWaitingRef.current))
        );
        if (unsettled.length > 0) {
          setFailures((current) => {
            const next = { ...current };
            for (const field of unsettled) next[field] = Math.max(current[field] ?? 0, seq);
            return next;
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
    saveError: describeFailures(failures, t),
    clearSaveError,
    setToggleWaiting,
    refresh: () => mutate(),
  };
}
