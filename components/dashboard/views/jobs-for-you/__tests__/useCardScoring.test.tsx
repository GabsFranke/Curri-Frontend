import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig, useSWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type { FeedItem, FeedResponse, MatchRun, PostingScoreResponse } from "@/types/jobs.types";
import { toCardScoreError, useCardScoring } from "../hooks/useCardScoring";
import { useJobsFeed } from "../hooks/useJobsFeed";
import { useMatchRuns } from "../hooks/useMatchRuns";
import { usePostingDetail } from "../hooks/usePostingDetail";

jest.mock("@/lib/api/jobs");

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

const FOUND_AT = "2026-10-01T00:00:00.000Z";

const makeItem = (postingId: string): FeedItem => ({
  postingId,
  job: {
    id: postingId,
    source: "fixture",
    title: "Engineer",
    company: "Acme",
    description: "Snippet",
    url: "https://example.com/job",
    location: "Berlin",
    postedDate: FOUND_AT,
  },
  state: {
    firstFoundAt: FOUND_AT,
    lastFoundAt: FOUND_AT,
    seenAt: null,
    savedAt: null,
    hiddenAt: null,
    appliedAt: null,
    tailoredCvId: null,
  },
  isNew: false,
  isStale: false,
  providerLastSeenAt: FOUND_AT,
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
  scorable: true,
  requirements: null,
  scoring: null,
  scoringRunId: null,
});

const cardRun: MatchRun = {
  id: "card-run",
  status: "queued",
  origin: "card",
  lane: "single",
  queuePosition: 1,
  estimatedCostCents: 1.5,
  searchRunId: null,
  free: false,
  postingIds: ["p1"],
  total: 1,
  scored: 0,
  skipped: [],
  charge: null,
  error: null,
  createdAt: FOUND_AT,
  startedAt: null,
  finishedAt: null,
};

const FEED: FeedResponse = {
  items: [makeItem("p1"), makeItem("p2")],
  total: 2,
  page: 1,
  limit: 20,
  hasMore: false,
  counts: { new: 0, saved: 0, applied: 0, hidden: 0 },
};

/** A cache with one feed page and p1's detail, so the patches can be read back. */
function setup(onQueued = jest.fn()) {
  const cache = new Map();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>{children}</SWRConfig>
  );
  const view = renderHook(
    () => {
      const scoring = useCardScoring({ onQueued });
      const { mutate } = useSWRConfig();
      // The page on screen (it refetches when the feeds are revalidated) and p1's open drawer.
      const feed = useJobsFeed({ view: "all" });
      const detail = usePostingDetail("p1");
      // The queue, as the view follows it.
      const queue = useMatchRuns();
      return { scoring, mutate, feed, detail, queue };
    },
    { wrapper }
  );
  return { ...view, onQueued };
}

beforeEach(() => {
  jest.clearAllMocks();
  api.getFeed.mockResolvedValue(FEED);
  api.getPosting.mockResolvedValue(makeItem("p1"));
  api.getActiveMatchRun.mockResolvedValue({ run: null, runs: [] });
});

describe("toCardScoreError", () => {
  it.each<[string, unknown, string, boolean]>([
    ["a 402", apiError(402, { statusCode: 402, message: "Insufficient funds", details: { requiredCents: 2 } }), "Not enough balance.", true],
    [
      "a full queue",
      apiError(409, { statusCode: 409, code: "MATCH_QUEUE_FULL", message: "Queue full", details: { maxRuns: 20 } }),
      "Too many waiting. Try again in a few minutes.",
      false,
    ],
    [
      "a job with only a short description",
      apiError(422, { statusCode: 422, code: "DESCRIPTION_TOO_SHORT", message: "raw backend text" }),
      "This job only has a short description. Add its full description to score it.",
      false,
    ],
    [
      "a job that left the list",
      apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Job not found" }),
      "This job is no longer in your list.",
      false,
    ],
    ["a server error", apiError(500, "Internal server error"), "Could not score this job. Please try again.", false],
    [
      "no answer",
      Object.assign(new Error("Network Error"), { statusCode: 503 }),
      "Could not reach Curri. Check your connection and try again.",
      false,
    ],
  ])("explains %s on the card", (_label, error, message, addBalance) => {
    expect(toCardScoreError(error)).toEqual({ message, addBalance });
  });

  it("points an empty profile to the profile page", () => {
    const error = apiError(422, { statusCode: 422, code: "PROFILE_EMPTY", message: "raw backend text" });
    expect(toCardScoreError(error)).toEqual({
      message: "Add your profile first: a score compares the job with it.",
      addBalance: false,
      profileLink: true,
    });
  });
});

describe("useCardScoring", () => {
  it("queues the job, shows its state on every cached copy at once and follows the run", async () => {
    const response: PostingScoreResponse = { postingId: "p1", scoring: "queued", run: cardRun };
    api.scorePosting.mockResolvedValue(response);
    const { result, onQueued } = setup();
    await waitFor(() => expect(result.current.feed.items).toHaveLength(2));
    await waitFor(() => expect(result.current.detail.item?.postingId).toBe("p1"));

    await act(async () => {
      await result.current.scoring.score(makeItem("p1"));
    });

    expect(api.scorePosting).toHaveBeenCalledWith("p1");
    expect(result.current.feed.items.map((item) => [item.postingId, item.scoring, item.scoringRunId])).toEqual([
      ["p1", "queued", "card-run"],
      ["p2", null, null],
    ]);
    expect(result.current.detail.item?.scoring).toBe("queued");
    expect(onQueued).toHaveBeenCalledWith(response);
    expect(result.current.scoring.errorOf("p1")).toBeNull();
  });

  it("sends one request per job at a time, and several jobs in a row", async () => {
    let finish: (response: PostingScoreResponse) => void = () => undefined;
    api.scorePosting.mockImplementation(
      (postingId) =>
        new Promise((resolve) => {
          if (postingId === "p1") finish = resolve;
          else resolve({ postingId, scoring: "queued", run: cardRun });
        })
    );
    const { result } = setup();

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.scoring.score(makeItem("p1"));
    });
    expect(result.current.scoring.isRequesting("p1")).toBe(true);
    await act(async () => {
      await result.current.scoring.score(makeItem("p1"));
      await result.current.scoring.score(makeItem("p2"));
    });
    expect(api.scorePosting.mock.calls.map(([postingId]) => postingId)).toEqual(["p1", "p2"]);
    expect(result.current.scoring.isRequesting("p2")).toBe(false);

    await act(async () => {
      finish({ postingId: "p1", scoring: "scoring", run: { ...cardRun, status: "running" } });
      await first;
    });
    expect(result.current.scoring.isRequesting("p1")).toBe(false);
  });

  it("keeps a failure on that job until its next try", async () => {
    api.scorePosting.mockRejectedValueOnce(
      apiError(402, { statusCode: 402, message: "Insufficient funds", details: { requiredCents: 2, availableCents: 0 } })
    );
    const { result, onQueued } = setup();

    await act(async () => {
      await result.current.scoring.score(makeItem("p1"));
    });
    expect(result.current.scoring.errorOf("p1")).toEqual({ message: "Not enough balance.", addBalance: true });
    expect(result.current.scoring.errorOf("p2")).toBeNull();
    expect(onQueued).not.toHaveBeenCalled();

    api.scorePosting.mockResolvedValueOnce({ postingId: "p1", scoring: "queued", run: cardRun });
    await act(async () => {
      await result.current.scoring.score(makeItem("p1"));
    });
    expect(result.current.scoring.errorOf("p1")).toBeNull();
  });

  it("reads the feed again after an unknown outcome, so a job queued anyway shows it", async () => {
    api.scorePosting.mockRejectedValueOnce(apiError(500, "Internal server error"));
    const { result } = setup();
    await waitFor(() => expect(result.current.feed.items).toHaveLength(2));
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));
    api.getFeed.mockResolvedValue({ ...FEED, items: [{ ...makeItem("p1"), scoring: "queued", scoringRunId: "card-run" }] });
    api.getActiveMatchRun.mockResolvedValue({ run: cardRun, runs: [cardRun] });

    await act(async () => {
      await result.current.scoring.score(makeItem("p1"));
    });
    expect(result.current.scoring.errorOf("p1")?.message).toBe("Could not score this job. Please try again.");
    await waitFor(() => expect(result.current.feed.items[0].scoring).toBe("queued"));
    // The queue is read again too, so the run that took the job is followed.
    await waitFor(() => expect(result.current.queue.runs).toEqual([cardRun]));
  });

  it("drops a failure once its job is queued, scoring or scored another way", async () => {
    api.scorePosting.mockRejectedValue(apiError(500, "Internal server error"));
    const { result } = setup();
    await act(async () => {
      await result.current.scoring.score(makeItem("p1"));
      await result.current.scoring.score(makeItem("p2"));
    });
    expect(result.current.scoring.errorOf("p1")).not.toBeNull();

    act(() =>
      result.current.scoring.clearResolved([
        { ...makeItem("p1"), scoring: "queued", scoringRunId: "bulk-run" },
        makeItem("p2"),
      ])
    );
    expect(result.current.scoring.errorOf("p1")).toBeNull();
    expect(result.current.scoring.errorOf("p2")).not.toBeNull();

    act(() =>
      result.current.scoring.clearResolved([
        { ...makeItem("p2"), match: { ...({} as NonNullable<FeedItem["match"]>), overall: 80 } },
      ])
    );
    expect(result.current.scoring.errorOf("p2")).toBeNull();
  });

  it("reads the feed and the job's detail again after a 422 DESCRIPTION_TOO_SHORT, so the card offers Add description", async () => {
    api.scorePosting.mockRejectedValueOnce(
      apiError(422, { statusCode: 422, code: "DESCRIPTION_TOO_SHORT", message: "raw backend text" })
    );
    const { result } = setup();
    await waitFor(() => expect(result.current.feed.items).toHaveLength(2));
    await waitFor(() => expect(result.current.detail.item).toBeTruthy());
    const tooShort = { ...makeItem("p1"), scorable: false };
    api.getFeed.mockResolvedValue({ ...FEED, items: [tooShort, makeItem("p2")] });
    api.getPosting.mockResolvedValue(tooShort);
    const postingReads = api.getPosting.mock.calls.length;

    await act(async () => {
      await result.current.scoring.score(makeItem("p1"));
    });

    expect(result.current.scoring.errorOf("p1")?.message).toBe(
      "This job only has a short description. Add its full description to score it."
    );
    await waitFor(() => expect(result.current.feed.items[0].scorable).toBe(false));
    await waitFor(() => expect(result.current.detail.item?.scorable).toBe(false));
    expect(api.getPosting.mock.calls.length).toBeGreaterThan(postingReads);
  });

  it("reads nothing again after a known refusal", async () => {
    api.scorePosting.mockRejectedValueOnce(
      apiError(409, { statusCode: 409, code: "MATCH_QUEUE_FULL", message: "Queue full", details: { maxRuns: 20, maxJobs: 500 } })
    );
    const { result } = setup();
    await waitFor(() => expect(result.current.feed.items).toHaveLength(2));
    const reads = api.getFeed.mock.calls.length;

    await act(async () => {
      await result.current.scoring.score(makeItem("p1"));
    });
    expect(result.current.scoring.errorOf("p1")?.message).toBe("Too many waiting. Try again in a few minutes.");
    expect(api.getFeed).toHaveBeenCalledTimes(reads);
  });
});
