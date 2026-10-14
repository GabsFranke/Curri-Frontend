import { useEffect, useReducer, useRef } from "react";
import { NO_AUTO_REFRESH, isOutcomeUnknown, type AutoRefresh } from "@/lib/jobs/jobUtils";
import {
  endedRefreshRunIds,
  refreshSteps as steps,
  runsAgain,
  type RefreshStep as Step,
} from "@/lib/jobs/scoreRefreshSteps";
import type {
  FeedItem,
  MatchRun,
  RefreshableOutdatedReason,
  ScoreSelection,
  ScoreSettings,
} from "@/types/jobs.types";
import type { StartMatchRunOptions } from "./useMatchRuns";

/** Why the page refreshes scores: the profile changed, or the scores are an older scorer's. */
export type ScoreRefreshReason = RefreshableOutdatedReason;

/** The refresh run's progress line in the run area. */
export const SCORE_REFRESH_LABELS: Record<ScoreRefreshReason, string> = {
  profile: "Updating your scores after your profile changed",
  scorer: "Updating your scores to the new scoring",
};

/** The selection of each refresh: one reason per run, so its progress line is exact. */
export const REFRESH_SELECTIONS: Record<ScoreRefreshReason, ScoreSelection> = {
  scorer: { kind: "outdated", reasons: ["scorer"] },
  profile: { kind: "outdated", reasons: ["profile"] },
};

/** The refreshes in the order they run: the older scorer's (free) first. */
const REASONS: readonly ScoreRefreshReason[] = ["scorer", "profile"];

export interface UseScoreRefreshOptions {
  /** The jobs on screen; none while the inbox is not shown. */
  items: FeedItem[];
  /** The auto-score settings; undefined while they load. */
  settings: ScoreSettings | undefined;
  /** The settings could not be read: auto-score counts as off. */
  settingsFailed: boolean;
  /** The scoring queue was read at least once. */
  queueLoaded: boolean;
  /** The scoring queue could not be read: no refresh can start. */
  queueFailed: boolean;
  /** Queued and running runs. */
  activeRuns: MatchRun[];
  /** Runs that ended (the match runs' `finished`). */
  finishedRuns: MatchRun[];
  /** Starts a run through the scoring queue and resolves with it (the match runs' `start`). */
  start: (selection: ScoreSelection, options: StartMatchRunOptions) => Promise<MatchRun>;
  /** The queue as last read (the match runs' `queueNow`): a start whose answer was lost re-read it. */
  readQueue: () => MatchRun[];
}

/** A scored, scorable job outdated for `reason` that no run holds: what a refresh selects. */
const outdatedFor = (item: FeedItem, reason: ScoreRefreshReason) =>
  item.match !== null &&
  item.scoreOutdated &&
  item.outdatedReason === reason &&
  item.scorable !== false &&
  !item.scoring;

/** The step still to come or under way (not over). */
const open = (step: Step | undefined) => step?.status !== "done";

/**
 * The reason of a refresh run the page does not follow yet: the reason
 * whose start is on its way (the queue lists its run before the answer is
 * read), else what the jobs it holds are outdated for, else the older
 * scorer's while none of those shows outdated on screen (a run for them
 * would hold them), else the profile's.
 */
function reasonOf(run: MatchRun, items: FeedItem[], scorerOutdated: boolean): ScoreRefreshReason {
  const pending = REASONS.find((reason) => steps[reason]?.status === "starting");
  if (pending) return pending;
  const held = items.filter((item) => item.scoringRunId === run.id);
  if (held.some((item) => item.outdatedReason === "scorer")) return "scorer";
  if (held.some((item) => item.outdatedReason === "profile")) return "profile";
  return scorerOutdated ? "profile" : "scorer";
}

/**
 * Refreshes outdated scores once per page load (Jobs scoring v3, 3.4), one
 * reason per run, never while a run is queued or running:
 * 1. scores an older scorer made, whatever the setting:
 *    `{ kind: 'outdated', reasons: ['scorer'] }` with `maxCostCents` 0 (free
 *    in full, the profile reading too);
 * 2. then, with auto-score on, scores outdated by a profile change:
 *    `{ kind: 'outdated', reasons: ['profile'] }` within auto-score's limit
 *    per search (`maxCostCents`).
 * Each starts at most once per page load (`refreshSteps`, module level), and
 * once more for the profile after each profile save (a save during a profile
 * refresh lets one more start when that one is over); only for jobs on
 * screen it would select. A start the server refuses (cost, balance, a full queue)
 * ends that step without a retry, and never the other one. After a lost
 * answer, a refresh run the re-read queue lists is followed; so is one
 * started before a reload (origin `refresh`). The runs keep the summaries
 * of the runs before them.
 *
 * `autoRefresh` says which outdated scores a refresh still takes care of,
 * so their cards say nothing until it ends (see `scoreNotice`); nothing
 * once the queue cannot be read. `run` is the refresh run under way, for
 * its progress line.
 */
export function useScoreRefresh({
  items,
  settings,
  settingsFailed,
  queueLoaded,
  queueFailed,
  activeRuns,
  finishedRuns,
  start,
  readQueue,
}: UseScoreRefreshOptions): {
  autoRefresh: AutoRefresh;
  run: { id: string; reason: ScoreRefreshReason } | null;
} {
  // Bumped whenever a step changes (a start answered, a run ended): the effect runs again on it, so the next step can start.
  const [tick, rerender] = useReducer((count: number) => count + 1, 0);
  const startRef = useRef(start);
  startRef.current = start;
  const readQueueRef = useRef(readQueue);
  readQueueRef.current = readQueue;

  const settingsKnown = settings !== undefined || settingsFailed;
  const autoScore = settings?.autoScore === true;
  const limitCents = settings?.limitCents;
  const profileOutdated = items.some((item) => outdatedFor(item, "profile"));
  const scorerOutdated = items.some((item) => outdatedFor(item, "scorer"));
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    if (!queueLoaded) return;
    let changed = false;
    const listedIds = new Set(activeRuns.map((run) => run.id));
    /** The step follows a run the queue still lists: it is never reassigned. */
    const busy = (reason: ScoreRefreshReason) => {
      const step = steps[reason];
      return step?.status === "running" && listedIds.has(step.runId);
    };
    // A followed run that ended: its step is over, or empty again when a profile save came meanwhile
    // (one more refresh may start). Ended runs are never followed again.
    for (const reason of REASONS) {
      const step = steps[reason];
      if (step?.status !== "running") continue;
      const listed = listedIds.has(step.runId);
      if (finishedRuns.some((run) => run.id === step.runId) || (step.seen && !listed)) {
        endedRefreshRunIds.add(step.runId);
        if (runsAgain(step)) delete steps[reason];
        else steps[reason] = { status: "done" };
        changed = true;
      } else if (listed) {
        step.seen = true;
      }
    }
    const followed = new Set(
      REASONS.map((reason) => steps[reason]).flatMap((step) => (step?.status === "running" ? [step.runId] : []))
    );
    // A refresh run the page does not follow: one started before a reload, or by a start whose answer was lost.
    // It goes to its reason's step, or the other one, only while that step follows no listed run; else it is
    // left alone (two runs never take turns on one step).
    for (const run of activeRuns) {
      if (run.origin !== "refresh" || followed.has(run.id) || endedRefreshRunIds.has(run.id)) continue;
      const preferred = reasonOf(run, itemsRef.current, scorerOutdated);
      const reason = [preferred, ...REASONS.filter((other) => other !== preferred)].find((candidate) => !busy(candidate));
      if (!reason) continue;
      // A real change: the run was followed by no step. A profile save during its start carries over.
      steps[reason] = { status: "running", runId: run.id, seen: true, runAgain: runsAgain(steps[reason]) || undefined };
      followed.add(run.id);
      changed = true;
    }
    // The next refresh may start in this same pass (a step that just ended leaves the deps as they were).
    let next: ScoreRefreshReason | null = null;
    const inFlight = activeRuns.length > 0 || REASONS.some((reason) => steps[reason] && open(steps[reason]));
    if (!inFlight && scorerOutdated && !steps.scorer) next = "scorer";
    else if (!inFlight && settingsKnown && autoScore && profileOutdated && !steps.profile) next = "profile";
    if (!next || (next === "profile" && limitCents === undefined)) {
      if (changed) rerender();
      return;
    }
    const reason = next;
    steps[reason] = { status: "starting" };
    rerender();
    startRef
      .current(REFRESH_SELECTIONS[reason], {
        maxCostCents: reason === "profile" ? (limitCents ?? 0) : 0,
        keepSummaries: true,
      })
      .then((run) => {
        const current = steps[reason];
        // Already followed (the queue listed it first), or already over: nothing to change.
        if ((current?.status === "running" && current.runId === run.id) || endedRefreshRunIds.has(run.id)) return;
        steps[reason] = { status: "running", runId: run.id, seen: false, runAgain: runsAgain(current) || undefined };
      })
      .catch((err: unknown) => {
        // Refused: over (empty again after a profile save meanwhile). A lost answer: the start re-read the queue,
        // which lists the run if it was made.
        const current = steps[reason];
        const lost = isOutcomeUnknown(err)
          ? readQueueRef.current().find((run) => run.origin === "refresh" && !endedRefreshRunIds.has(run.id))
          : undefined;
        if (lost) steps[reason] = { status: "running", runId: lost.id, seen: true, runAgain: runsAgain(current) || undefined };
        else if (runsAgain(current)) delete steps[reason];
        else steps[reason] = { status: "done" };
      })
      .finally(rerender);
  }, [tick, queueLoaded, activeRuns, finishedRuns, scorerOutdated, profileOutdated, settingsKnown, autoScore, limitCents]);

  if (queueFailed) return { autoRefresh: NO_AUTO_REFRESH, run: null };
  // Until the settings are read, a profile-outdated card waits too: a warning that would vanish is worse than a late one.
  const profileOn = !settingsKnown || autoScore;
  const running = REASONS.map((reason) => ({ reason, step: steps[reason] })).find(
    ({ step }) => step?.status === "running"
  );
  return {
    autoRefresh: { scorer: open(steps.scorer), profile: profileOn && open(steps.profile) },
    run: running?.step?.status === "running" ? { id: running.step.runId, reason: running.reason } : null,
  };
}
