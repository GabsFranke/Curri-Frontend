import { renderHook } from "@testing-library/react";
import { refreshSteps, resetScoreRefreshes } from "@/lib/jobs/scoreRefreshSteps";
import type { FeedItem, JobMatchScore, MatchRun, ScoreSettings } from "@/types/jobs.types";
import { useScoreRefresh, type UseScoreRefreshOptions } from "../hooks/useScoreRefresh";

const AT = "2026-10-13T10:00:00.000Z";

const run = (id: string, postingIds: string[]): MatchRun => ({
  id,
  status: "running",
  origin: "refresh",
  lane: "bulk",
  queuePosition: null,
  estimatedCostCents: 0,
  searchRunId: null,
  free: false,
  postingIds,
  total: postingIds.length,
  scored: 0,
  skipped: [],
  charge: null,
  error: null,
  createdAt: AT,
  startedAt: AT,
  finishedAt: null,
});

const item = (postingId: string, extra: Partial<FeedItem> = {}): FeedItem => ({
  postingId,
  job: {
    id: postingId,
    source: "fixture",
    title: `Job ${postingId}`,
    company: "Acme",
    description: "Snippet",
    url: "",
    location: "Remote",
    postedDate: AT,
  },
  state: { firstFoundAt: AT, lastFoundAt: AT, seenAt: null, savedAt: null, hiddenAt: null, appliedAt: null, tailoredCvId: null },
  isNew: false,
  isStale: false,
  providerLastSeenAt: AT,
  match: { overall: 72, summary: "Re-scoring with the new scoring..." } as JobMatchScore,
  scoreOutdated: true,
  outdatedReason: "scorer",
  scorable: true,
  ...extra,
});

const SETTINGS: ScoreSettings = {
  autoScore: true,
  limitCents: 100,
  minLimitCents: 10,
  maxLimitCents: 500,
  maxJobsPerSearch: 200,
  updatedAt: AT,
};

const options = (extra: Partial<UseScoreRefreshOptions>): UseScoreRefreshOptions => ({
  items: [],
  settings: SETTINGS,
  settingsFailed: false,
  queueLoaded: true,
  queueFailed: false,
  activeRuns: [],
  finishedRuns: [],
  start: jest.fn(() => new Promise<MatchRun>(() => undefined)),
  readQueue: () => [],
  ...extra,
});

beforeEach(() => resetScoreRefreshes());

describe("useScoreRefresh", () => {
  it("follows two refresh runs listed at once with one step each, in a bounded number of renders", () => {
    // Two tabs raced at page load: S holds the card outdated by the older scorer, P holds nothing here.
    const scorerRun = run("refresh-s", ["p-1"]);
    const profileRun = run("refresh-p", ["p-2"]);
    let renders = 0;
    const start = jest.fn(() => new Promise<MatchRun>(() => undefined));
    const { result, rerender } = renderHook(
      (props: UseScoreRefreshOptions) => {
        renders += 1;
        // A render loop fails the test instead of hanging it.
        if (renders > 50) throw new Error("render loop");
        return useScoreRefresh(props);
      },
      {
        initialProps: options({
          items: [item("p-1", { scoring: "scoring", scoringRunId: "refresh-s" })],
          activeRuns: [scorerRun, profileRun],
          start,
        }),
      }
    );

    expect(renders).toBeLessThan(10);
    expect(refreshSteps.scorer).toEqual({ status: "running", runId: "refresh-s", seen: true });
    expect(refreshSteps.profile).toEqual({ status: "running", runId: "refresh-p", seen: true });
    expect(result.current.run).toEqual({ id: "refresh-s", reason: "scorer" });

    // A new list with the same runs (a poll) changes nothing and starts nothing.
    const before = renders;
    rerender(
      options({
        items: [item("p-1", { scoring: "scoring", scoringRunId: "refresh-s" })],
        activeRuns: [run("refresh-s", ["p-1"]), run("refresh-p", ["p-2"])],
        start,
      })
    );
    expect(renders - before).toBeLessThan(5);
    expect(refreshSteps.scorer).toEqual({ status: "running", runId: "refresh-s", seen: true });
    expect(refreshSteps.profile).toEqual({ status: "running", runId: "refresh-p", seen: true });
    expect(start).not.toHaveBeenCalled();
  });

  it("leaves a third listed refresh run alone while both steps follow listed runs", () => {
    let renders = 0;
    renderHook(() => {
      renders += 1;
      if (renders > 50) throw new Error("render loop");
      return useScoreRefresh(
        options({ activeRuns: [run("refresh-a", ["p-1"]), run("refresh-b", ["p-2"]), run("refresh-c", ["p-3"])] })
      );
    });
    expect(renders).toBeLessThan(10);
    const followed = [refreshSteps.scorer, refreshSteps.profile].map((step) => (step?.status === "running" ? step.runId : null));
    expect(new Set(followed).size).toBe(2);
    expect(followed).not.toContain("refresh-c");
  });
});
