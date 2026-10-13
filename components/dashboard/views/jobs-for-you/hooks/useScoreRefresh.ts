import { useEffect, useRef, useState } from "react";
import { NO_AUTO_REFRESH, type AutoRefresh } from "@/lib/jobs/jobUtils";
import type { FeedItem, MatchRun, ScoreSelection, ScoreSettings } from "@/types/jobs.types";
import type { StartMatchRunOptions } from "./useMatchRuns";

/** Why the page refreshes scores: the profile changed, or the scores are an older scorer's. */
export type ScoreRefreshReason = "profile" | "scorer";

/** The refresh run's progress line in the run area. */
export const SCORE_REFRESH_LABELS: Record<ScoreRefreshReason, string> = {
  profile: "Updating your scores after your profile changed",
  scorer: "Updating your scores to the new scoring",
};

/** The one selection a refresh starts: every outdated score the server can refresh. */
export const OUTDATED_SELECTION: ScoreSelection = { kind: "outdated" };

export interface UseScoreRefreshOptions {
  /** The jobs on screen; none while the inbox is not shown. */
  items: FeedItem[];
  /** The auto-score settings; undefined while they load. */
  settings: ScoreSettings | undefined;
  /** The settings could not be read: auto-score counts as off. */
  settingsFailed: boolean;
  /** The scoring queue was read at least once. */
  queueLoaded: boolean;
  /** Queued and running runs. */
  activeRuns: MatchRun[];
  /** Runs that ended (the match runs' `finished`). */
  finishedRuns: MatchRun[];
  /** Starts a run through the scoring queue and resolves with it (the match runs' `start`). */
  start: (selection: ScoreSelection, options: StartMatchRunOptions) => Promise<MatchRun>;
}

type Phase =
  | { kind: "idle" }
  | { kind: "starting"; reason: ScoreRefreshReason; autoScore: boolean }
  | { kind: "running"; reason: ScoreRefreshReason; autoScore: boolean; runId: string }
  | { kind: "done" };

/** A scored, scorable job outdated for `reason` that no run holds. */
const outdatedFor = (item: FeedItem, reason: ScoreRefreshReason) =>
  item.match !== null &&
  item.scoreOutdated &&
  item.outdatedReason === reason &&
  item.scorable !== false &&
  !item.scoring;

/**
 * Refreshes outdated scores once per page load (Jobs scoring v3, 3.4). When
 * the jobs on screen have scores outdated by a profile change and
 * auto-score is on, or scores made by an older scorer (free, so whatever
 * the setting), it starts ONE `{ kind: 'outdated' }` run through the
 * scoring queue, within auto-score's limit per search (`maxCostCents`; 0
 * with auto-score off, so only a free refresh starts). It waits for the
 * settings and the queue, and never starts while a run is queued or
 * running. A start the server refuses (cost, balance, a full queue) is not
 * retried.
 *
 * `autoRefresh` says which outdated scores the refresh takes care of, so
 * their cards say nothing until it ends (see `scoreNotice`); after that, or
 * when it could not start, they say "Score may be outdated" with Re-score.
 * `run` is the refresh run while it is followed, for its progress copy.
 */
export function useScoreRefresh({
  items,
  settings,
  settingsFailed,
  queueLoaded,
  activeRuns,
  finishedRuns,
  start,
}: UseScoreRefreshOptions): {
  autoRefresh: AutoRefresh;
  run: { id: string; reason: ScoreRefreshReason } | null;
} {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  /** Set once a refresh was asked for: never a second one in this page load. */
  const requestedRef = useRef(false);
  /** The refresh run was seen in the queue: leaving it means it ended. */
  const seenActiveRef = useRef(false);
  const startRef = useRef(start);
  startRef.current = start;

  const settingsKnown = settings !== undefined || settingsFailed;
  const autoScore = settings?.autoScore === true;
  const profileOutdated = items.some((item) => outdatedFor(item, "profile"));
  const scorerOutdated = items.some((item) => outdatedFor(item, "scorer"));
  const queueBusy = activeRuns.length > 0;

  useEffect(() => {
    if (requestedRef.current || !settingsKnown || !queueLoaded || queueBusy) return;
    if (!scorerOutdated && !(autoScore && profileOutdated)) return;
    requestedRef.current = true;
    const reason: ScoreRefreshReason = scorerOutdated ? "scorer" : "profile";
    setPhase({ kind: "starting", reason, autoScore });
    startRef
      .current(OUTDATED_SELECTION, { maxCostCents: autoScore && settings ? settings.limitCents : 0 })
      .then((run) => setPhase({ kind: "running", reason, autoScore, runId: run.id }))
      .catch(() => setPhase({ kind: "done" }));
  }, [settingsKnown, queueLoaded, queueBusy, scorerOutdated, profileOutdated, autoScore, settings]);

  const runId = phase.kind === "running" ? phase.runId : null;
  const listed = runId !== null && activeRuns.some((run) => run.id === runId);
  const finished = runId !== null && finishedRuns.some((run) => run.id === runId);
  useEffect(() => {
    if (listed) seenActiveRef.current = true;
    if (runId !== null && (finished || (seenActiveRef.current && !listed))) setPhase({ kind: "done" });
  }, [runId, listed, finished]);

  if (phase.kind === "done") return { autoRefresh: NO_AUTO_REFRESH, run: null };
  // Until the settings are read, a profile-outdated card waits too: a warning that would vanish is worse than a late one.
  const willRefreshProfile = phase.kind === "idle" ? !settingsKnown || autoScore : phase.autoScore;
  return {
    autoRefresh: { profile: willRefreshProfile, scorer: true },
    run: phase.kind === "running" ? { id: phase.runId, reason: phase.reason } : null,
  };
}
