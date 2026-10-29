import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { estimateMatchRun } from "@/lib/api/jobs";
import type { ScoreEstimate, ScoreSelection } from "@/types/jobs.types";
import ScoreMatchesDialog, {
  FREE_SCORES_GONE_NOTICE,
  TOP_ESTIMATE_DEBOUNCE_MS,
  type ScoreChoices,
  type ScoreMatchesDialogProps,
} from "../components/ScoreMatchesDialog";

jest.mock("@/lib/api/jobs", () => ({ estimateMatchRun: jest.fn() }));

const mockEstimate = estimateMatchRun as jest.MockedFunction<typeof estimateMatchRun>;

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

const insufficientFunds = () =>
  apiError(402, {
    statusCode: 402,
    message: "Insufficient funds",
    error: "InsufficientFunds",
    details: { requiredCents: 150, availableCents: 50, shortfallCents: 100 },
  });

const freeMatchUnavailable = () =>
  apiError(409, { statusCode: 409, code: "FREE_MATCH_UNAVAILABLE", message: "Free match unavailable" });

const POSTING_IDS = ["posting-a", "posting-b", "posting-c"];

const paidEstimate: ScoreEstimate = {
  selectionKind: "ids",
  totalJobs: 3,
  selectedJobs: 3,
  matchingJobs: 3,
  alreadyQueuedJobs: 0,
  unscorableJobs: 0,
  cachedJobs: 1,
  uncachedJobs: 2,
  alreadyScoredJobs: 0,
  free: false,
  freeMatchUsed: true,
  freeMatchEligible: true,
  profileSectionsFilled: 5,
  maxJobs: 50,
  cap: 50,
  capped: false,
  estimatedCostCents: 4.5,
  balanceCents: 500,
  reservedCents: 0,
  availableCents: 500,
  sufficientBalance: true,
  affordableJobs: 3,
  queueAhead: { runs: 0, jobs: 0 },
};

const freeEstimate: ScoreEstimate = {
  ...paidEstimate,
  free: true,
  freeScoresLeft: 25,
  freeMatchUsed: false,
  maxJobs: 25,
  cap: 25,
  estimatedCostCents: 0,
};

/** The ids selection of these postings. */
const ids = (...postingIds: string[]): ScoreSelection => ({ kind: "ids", postingIds });

function renderDialog(overrides: Partial<ScoreMatchesDialogProps> = {}) {
  const props: ScoreMatchesDialogProps = {
    postingIds: POSTING_IDS,
    onStart: jest.fn(() => Promise.resolve()),
    onClose: jest.fn(),
    ...overrides,
  };
  const view = render(<ScoreMatchesDialog {...props} />);
  return { ...props, ...view };
}


beforeEach(() => jest.clearAllMocks());

describe("ScoreMatchesDialog", () => {
  it("estimates, then starts the run on confirm and closes once it started", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const { onStart, onClose } = renderDialog();

    expect(screen.getByRole("dialog", { name: "Score 3 jobs" })).toBeInTheDocument();
    expect(await screen.findByText("1 already analyzed (instant)")).toBeInTheDocument();
    expect(screen.getByText("2 need analysis")).toBeInTheDocument();
    expect(screen.getByText("Estimated cost about $0.05")).toBeInTheDocument();
    expect(screen.getByText("Available $5.00")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledWith(ids(...POSTING_IDS));
    expect(onStart).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    // The raw estimate the user saw is the most it may cost.
    expect(onStart).toHaveBeenCalledWith(ids(...POSTING_IDS), { maxCostCents: 4.5 });
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("does not close until the start resolves", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    let resolveStart: () => void = () => undefined;
    const onStart = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveStart = resolve;
        })
    );
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));

    expect(await screen.findByText("Starting...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Score 3 jobs" })).toBeDisabled();
    // The shell's Close and Escape wait too.
    const dialog = screen.getByRole("dialog", { name: "Score 3 jobs" });
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    resolveStart();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("confirms a free estimate with expectFree, says the free scores it uses, and caps the jobs at the ones left", async () => {
    // 2 free scores left for 3 jobs: the free run takes 2, the rest is for later.
    mockEstimate.mockResolvedValueOnce({
      ...freeEstimate,
      freeScoresLeft: 2,
      maxJobs: 2,
      cap: 2,
      capped: true,
      selectedJobs: 2,
    });
    const { onStart } = renderDialog();

    expect(await screen.findByText("Free")).toBeInTheDocument();
    expect(screen.getByText("Uses 2 of your 2 free scores.")).toBeInTheDocument();
    expect(screen.getByText("Your free scores cover 2 jobs of these. Score the rest after.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Score 2 jobs free" }));

    await waitFor(() =>
      expect(onStart).toHaveBeenCalledWith(ids("posting-a", "posting-b"), { expectFree: true, maxCostCents: 0 })
    );
  });

  it("says a free estimate is free, with no count, when an older backend does not send the scores left", async () => {
    const { freeScoresLeft: _left, ...older } = freeEstimate;
    mockEstimate.mockResolvedValueOnce(older);
    renderDialog();

    expect(await screen.findByText("Free")).toBeInTheDocument();
    expect(screen.queryByText(/free scores\./)).not.toBeInTheDocument();
  });

  it("says No cost for jobs already analyzed with the profile read, never free scores", async () => {
    mockEstimate.mockResolvedValueOnce({ ...paidEstimate, cachedJobs: 3, uncachedJobs: 0, estimatedCostCents: 0 });
    const { onStart } = renderDialog();

    expect(await screen.findByText("No cost")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Score 3 jobs at no cost");
    expect(screen.queryByText(/free/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Estimated cost/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));

    // Not free scores: no expectFree, and nothing may be charged.
    await waitFor(() => expect(onStart).toHaveBeenCalledWith(ids(...POSTING_IDS), { maxCostCents: 0 }));
  });

  it("keeps its own notice when the next estimate fails, and after Try again", async () => {
    mockEstimate
      .mockResolvedValueOnce(freeEstimate)
      .mockRejectedValueOnce(apiError(500, "boom"))
      .mockResolvedValueOnce(paidEstimate);
    const onStart = jest.fn(() => Promise.reject(freeMatchUnavailable()));
    renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs free" }));
    expect(await screen.findByText("Could not estimate the cost. Please try again.")).toBeInTheDocument();
    expect(screen.getByText(FREE_SCORES_GONE_NOTICE)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Estimated cost about $0.05")).toBeInTheDocument();
    expect(screen.getByText(FREE_SCORES_GONE_NOTICE)).toBeInTheDocument();
  });

  it("blocks confirm and links to billing when the balance is too low", async () => {
    mockEstimate.mockResolvedValueOnce({
      ...paidEstimate,
      balanceCents: 1,
      availableCents: 1,
      sufficientBalance: false,
      affordableJobs: 0,
    });
    const { onStart } = renderDialog();

    expect(await screen.findByText("Insufficient balance")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(screen.getByRole("button", { name: "Score 3 jobs" })).toBeDisabled();
    expect(onStart).not.toHaveBeenCalled();
  });

  it("shows required, available and shortfall on a 402 and stays open", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const onStart = jest.fn(() => Promise.reject(insufficientFunds()));
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));

    // The server's required amount is its estimate: written like one; the balance reads like every balance.
    expect(await screen.findByText("Required about $1.50, available $0.50, short by about $1.00.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(screen.getByRole("button", { name: "Score 3 jobs" })).toBeDisabled();
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(mockEstimate).toHaveBeenCalledTimes(1);
  });

  it("re-estimates as paid when the free scores went meanwhile (409 FREE_MATCH_UNAVAILABLE)", async () => {
    mockEstimate.mockResolvedValueOnce(freeEstimate).mockResolvedValueOnce(paidEstimate);
    const onStart = jest
      .fn<Promise<void>, Parameters<ScoreMatchesDialogProps["onStart"]>>()
      .mockRejectedValueOnce(freeMatchUnavailable())
      .mockResolvedValueOnce(undefined);
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs free" }));

    expect(await screen.findByText(FREE_SCORES_GONE_NOTICE)).toBeInTheDocument();
    expect(screen.getByText("Estimated cost about $0.05")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onStart).toHaveBeenNthCalledWith(1, ids(...POSTING_IDS), { expectFree: true, maxCostCents: 0 });
    expect(onStart).toHaveBeenNthCalledWith(2, ids(...POSTING_IDS), { maxCostCents: 4.5 });
  });

  it("shows a cost that changed before the start, and confirms the new one", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate).mockResolvedValueOnce({ ...paidEstimate, estimatedCostCents: 6 });
    const onStart = jest
      .fn<Promise<void>, Parameters<ScoreMatchesDialogProps["onStart"]>>()
      .mockRejectedValueOnce(
        apiError(409, {
          statusCode: 409,
          code: "ESTIMATE_CHANGED",
          message: "Estimate changed",
          details: { estimatedCostCents: 6 },
        })
      )
      .mockResolvedValueOnce(undefined);
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
    expect(await screen.findByText("The cost changed. Check the new estimate.")).toBeInTheDocument();
    expect(screen.getByText("Estimated cost about $0.06")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onStart).toHaveBeenNthCalledWith(1, ids(...POSTING_IDS), { maxCostCents: 4.5 });
    expect(onStart).toHaveBeenNthCalledWith(2, ids(...POSTING_IDS), { maxCostCents: 6 });
  });

  it("shows a paid estimate that turned free, and confirms it as free", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate).mockResolvedValueOnce(freeEstimate);
    const onStart = jest
      .fn<Promise<void>, Parameters<ScoreMatchesDialogProps["onStart"]>>()
      .mockRejectedValueOnce(
        apiError(409, { statusCode: 409, code: "ESTIMATE_CHANGED", message: "changed", details: { estimatedCostCents: 0 } })
      )
      .mockResolvedValueOnce(undefined);
    renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
    expect(await screen.findByText("The cost changed. Check the new estimate.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs free" }));
    await waitFor(() => expect(onStart).toHaveBeenCalledTimes(2));
    expect(onStart).toHaveBeenLastCalledWith(ids(...POSTING_IDS), { expectFree: true, maxCostCents: 0 });
  });

  it.each<[string, ScoreEstimate, () => unknown]>([
    ["FREE_MATCH_UNAVAILABLE", freeEstimate, freeMatchUnavailable],
    [
      "ESTIMATE_CHANGED",
      paidEstimate,
      () => apiError(409, { statusCode: 409, code: "ESTIMATE_CHANGED", message: "changed", details: { estimatedCostCents: 6 } }),
    ],
  ])("tells the caller its free scores may be out of date when a start is refused with %s", async (_code, estimate, error) => {
    mockEstimate.mockResolvedValueOnce(estimate).mockResolvedValueOnce(paidEstimate);
    const onStart = jest.fn(() => Promise.reject(error()));
    const onEstimateOutdated = jest.fn();
    renderDialog({ onStart, onEstimateOutdated });

    fireEvent.click(await screen.findByRole("button", { name: /^Score 3 jobs/ }));

    await waitFor(() => expect(mockEstimate).toHaveBeenCalledTimes(2));
    expect(onEstimateOutdated).toHaveBeenCalledTimes(1);
  });

  it.each<[string, () => unknown]>([
    ["402", insufficientFunds],
    ["MATCH_QUEUE_FULL", () => apiError(409, { statusCode: 409, code: "MATCH_QUEUE_FULL", message: "Queue full" })],
    ["NOTHING_TO_SCORE", () => apiError(409, { statusCode: 409, code: "NOTHING_TO_SCORE", message: "nothing" })],
    ["PROFILE_EMPTY", () => apiError(422, { statusCode: 422, code: "PROFILE_EMPTY", message: "empty" })],
    ["500", () => apiError(500, "boom")],
  ])("leaves the caller's free scores alone when a start is refused otherwise (%s)", async (_code, error) => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const onStart = jest.fn(() => Promise.reject(error()));
    const onEstimateOutdated = jest.fn();
    renderDialog({ onStart, onEstimateOutdated });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled());
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEstimateOutdated).not.toHaveBeenCalled();
  });

  it("says when every job is already scored or waiting (409 NOTHING_TO_SCORE), with no Score again", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const onStart = jest.fn(() =>
      Promise.reject(
        apiError(409, { statusCode: 409, code: "NOTHING_TO_SCORE", message: "nothing", details: { alreadyQueued: 3 } })
      )
    );
    renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
    expect(await screen.findByText("All of these jobs are already scored or waiting to be scored.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Score / })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("says the descriptions are too short when that is why a start had nothing to score", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const onStart = jest.fn(() =>
      Promise.reject(
        apiError(409, {
          statusCode: 409,
          code: "NOTHING_TO_SCORE",
          message: "nothing",
          details: { alreadyQueued: 0, unscorable: 2 },
        })
      )
    );
    renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
    expect(
      await screen.findByText(
        "None of these jobs can be scored: their descriptions are too short. Add a job's full description from its card to score it."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText("All of these jobs are already scored or waiting to be scored.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Score / })).not.toBeInTheDocument();
  });

  it("says when the queue is full (409 MATCH_QUEUE_FULL), keeps the estimate and lets the user retry", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const onStart = jest
      .fn<Promise<void>, Parameters<ScoreMatchesDialogProps["onStart"]>>()
      .mockRejectedValueOnce(
        apiError(409, {
          statusCode: 409,
          code: "MATCH_QUEUE_FULL",
          message: "Queue full",
          details: { maxRuns: 20, maxJobs: 500 },
        })
      )
      .mockResolvedValueOnce(undefined);
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
    expect(
      await screen.findByText("Too many scoring requests are waiting. Try again when some finish.")
    ).toBeInTheDocument();
    expect(screen.getByText("Estimated cost about $0.05")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("explains jobs already waiting, jobs too short to score, the set-aside balance and the queue ahead", async () => {
    mockEstimate.mockResolvedValueOnce({
      ...paidEstimate,
      selectedJobs: 2,
      totalJobs: 2,
      alreadyQueuedJobs: 1,
      unscorableJobs: 1,
      reservedCents: 20,
      availableCents: 480,
      queueAhead: { runs: 1, jobs: 40 },
    });
    renderDialog();

    expect(await screen.findByText("1 already waiting to be scored")).toBeInTheDocument();
    expect(screen.getByText("Left out, so they are never charged twice.")).toBeInTheDocument();
    // The server's count of jobs that cannot be scored (only a short description): said once.
    expect(screen.getByText("1 not scored: too little description")).toBeInTheDocument();
    expect(screen.getByText("Left out at no cost.")).toBeInTheDocument();
    expect(screen.queryByText(/full text from the job panel/)).not.toBeInTheDocument();
    expect(screen.getByText("Available $4.80")).toBeInTheDocument();
    expect(screen.getByText("$0.20 of your $5.00 balance is set aside for scoring already waiting.")).toBeInTheDocument();
    expect(screen.getByText("Starts after 40 jobs ahead in the queue.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Score 2 jobs" })).toBeEnabled();
  });

  it("says how many jobs the available balance covers when it is short", async () => {
    mockEstimate.mockResolvedValueOnce({
      ...paidEstimate,
      availableCents: 3,
      sufficientBalance: false,
      affordableJobs: 2,
    });
    renderDialog();

    expect(await screen.findByText("Your available balance covers 2 jobs.")).toBeInTheDocument();
    // Amounts from the estimate read like one; the available balance reads like every balance.
    expect(screen.getByText("Required about $0.05, available $0.03, short by about $0.02.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Score 3 jobs" })).toBeDisabled();
  });

  it("says when nothing is left to score and offers no Score", async () => {
    mockEstimate.mockResolvedValueOnce({
      ...paidEstimate,
      selectedJobs: 0,
      totalJobs: 0,
      cachedJobs: 0,
      uncachedJobs: 0,
      alreadyQueuedJobs: 3,
      estimatedCostCents: 0,
    });
    renderDialog();

    expect(await screen.findByText("All of these jobs are already scored or waiting to be scored.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();
  });

  it("says the descriptions are too short when only jobs with a short description are left", async () => {
    mockEstimate.mockResolvedValueOnce({
      ...paidEstimate,
      selectedJobs: 0,
      totalJobs: 0,
      cachedJobs: 0,
      uncachedJobs: 0,
      alreadyQueuedJobs: 0,
      unscorableJobs: 5,
      estimatedCostCents: 0,
    });
    renderDialog();

    expect(
      await screen.findByText(
        "None of these jobs can be scored: their descriptions are too short. Add a job's full description from its card to score it."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("5 not scored: too little description")).toBeInTheDocument();
    expect(screen.queryByText("All of these jobs are already scored or waiting to be scored.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();
  });

  describe("choice of jobs", () => {
    const FILTERS = { remote: true, titleExcludes: ["Senior"] };
    const choices = (overrides: Partial<ScoreChoices> = {}): ScoreChoices => ({
      pagePostingIds: ["posting-a", "posting-b"],
      filters: FILTERS,
      view: "all",
      ...overrides,
    });
    const filtersEstimate: ScoreEstimate = {
      ...paidEstimate,
      selectionKind: "filters",
      matchingJobs: 140,
      selectedJobs: 140,
      totalJobs: 140,
      cachedJobs: 40,
      uncachedJobs: 100,
      cap: 200,
      estimatedCostCents: 152.4,
      availableCents: 900,
      affordableJobs: 140,
    };
    /** Every outdated score: all already scored, so scoring them again replaces them. */
    const outdatedEstimate: ScoreEstimate = {
      ...paidEstimate,
      selectionKind: "outdated",
      matchingJobs: 7,
      selectedJobs: 7,
      totalJobs: 7,
      alreadyScoredJobs: 7,
      cachedJobs: 7,
      uncachedJobs: 0,
      cap: 200,
      estimatedCostCents: 10.5,
      affordableJobs: 7,
    };
    const topEstimate = (n: number): ScoreEstimate => ({
      ...filtersEstimate,
      selectionKind: "top",
      selectedJobs: n,
      totalJobs: n,
      cachedJobs: 0,
      uncachedJobs: n,
      capped: true,
      estimatedCostCents: n * 1.2,
    });
    /** Every unscored job of the page's two companies, loaded on screen or not. */
    const stacksEstimate: ScoreEstimate = {
      ...filtersEstimate,
      selectionKind: "stacks",
      matchingJobs: 12,
      selectedJobs: 12,
      totalJobs: 12,
      cachedJobs: 2,
      uncachedJobs: 10,
      estimatedCostCents: 14.4,
      affordableJobs: 12,
    };
    /** Answers each selection with its own estimate. */
    const estimateBySelection = () =>
      mockEstimate.mockImplementation(async (selection) => {
        if (selection.kind === "filters") return filtersEstimate;
        if (selection.kind === "outdated") return outdatedEstimate;
        if (selection.kind === "top") return topEstimate(selection.n);
        if (selection.kind === "stacks") return stacksEstimate;
        return { ...paidEstimate, selectedJobs: selection.postingIds.length, totalJobs: selection.postingIds.length };
      });

    it("offers the page, the filters and the top N, estimating the page first and counting the filters", async () => {
      estimateBySelection();
      const { onStart, onClose } = renderDialog({ choices: choices() });

      const dialog = screen.getByRole("dialog", { name: "Score jobs" });
      const group = within(dialog).getByRole("radiogroup", { name: "Which jobs?" });
      expect(within(group).getByRole("radio", { name: "Unscored jobs on this page (2)" })).toBeChecked();
      expect(
        await within(group).findByRole("radio", { name: "All unscored jobs matching your filters (140)" })
      ).not.toBeChecked();
      expect(within(group).getByRole("radio", { name: "Top unscored jobs by relevance" })).not.toBeChecked();
      expect(within(group).getByRole("textbox", { name: "Number of jobs" })).toHaveValue("25");
      expect(mockEstimate).toHaveBeenCalledWith(ids("posting-a", "posting-b"));
      expect(mockEstimate).toHaveBeenCalledWith({ kind: "filters", filters: FILTERS, view: "all" });

      fireEvent.click(await screen.findByRole("button", { name: "Score 2 jobs" }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onStart).toHaveBeenCalledWith(ids("posting-a", "posting-b"), { maxCostCents: 4.5 });
    });

    describe("on a list stacked by company", () => {
      const pageStacks = { stackKeys: ["mercado libre", "canonical"], sort: "match" as const };
      const stacks: ScoreSelection = {
        kind: "stacks",
        stackKeys: ["mercado libre", "canonical"],
        filters: FILTERS,
        view: "all",
        sort: "match",
      };

      it("this page scores every unscored job of the page's companies, counted by the estimate", async () => {
        estimateBySelection();
        const { onStart } = renderDialog({ choices: choices({ pageStacks }) });

        const group = screen.getByRole("radiogroup", { name: "Which jobs?" });
        expect(within(group).getByRole("radio", { name: "Unscored jobs on this page (Counting...)" })).toBeChecked();
        expect(
          await within(group).findByRole("radio", { name: "Unscored jobs on this page (12 from 2 companies)" })
        ).toBeChecked();
        expect(mockEstimate).toHaveBeenCalledWith(stacks);
        expect(mockEstimate).not.toHaveBeenCalledWith(ids("posting-a", "posting-b"));
        expect(screen.getByText("Estimated cost about $0.15")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Score 12 jobs" }));
        await waitFor(() => expect(onStart).toHaveBeenCalledWith(stacks, { maxCostCents: 14.4 }));
      });

      it("shows the same cap note as the filters' choice when the stacks hold more than one request scores", async () => {
        mockEstimate.mockImplementation(async (selection) =>
          selection.kind === "stacks"
            ? { ...stacksEstimate, matchingJobs: 260, selectedJobs: 200, totalJobs: 200, capped: true }
            : filtersEstimate
        );
        renderDialog({ choices: choices({ pageStacks }) });

        expect(await screen.findByText("Only the first 200 jobs are scored per request.")).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: "Unscored jobs on this page (260 from 2 companies)" })).toBeChecked();
        expect(screen.getByRole("button", { name: "Score 200 jobs" })).toBeEnabled();
      });

      it("moves to the filters' choice when the page's companies have nothing to score", async () => {
        mockEstimate.mockImplementation(async (selection) =>
          selection.kind === "stacks" ? { ...stacksEstimate, matchingJobs: 0, selectedJobs: 0, totalJobs: 0 } : filtersEstimate
        );
        renderDialog({ choices: choices({ pageStacks }) });

        const page = await screen.findByRole("radio", { name: "Unscored jobs on this page (0 from 2 companies)" });
        await waitFor(() => expect(page).toBeDisabled());
        expect(screen.getByRole("radio", { name: /^All unscored jobs matching your filters/ })).toBeChecked();
        expect(await screen.findByRole("button", { name: "Score 140 jobs" })).toBeEnabled();
      });

      it("counts the page's companies too when the dialog opens on another choice", async () => {
        estimateBySelection();
        renderDialog({
          choices: choices({ pageStacks, preset: { kind: "top", n: 7, filters: FILTERS, view: "all" } }),
        });

        expect(
          await screen.findByRole("radio", { name: "Unscored jobs on this page (12 from 2 companies)" })
        ).not.toBeChecked();
        expect(screen.getByRole("radio", { name: "Top unscored jobs by relevance" })).toBeChecked();
        expect(mockEstimate).toHaveBeenCalledWith(stacks);
      });
    });

    it("scores every unscored job matching the filters", async () => {
      estimateBySelection();
      const { onStart } = renderDialog({ choices: choices() });

      fireEvent.click(await screen.findByRole("radio", { name: /^All unscored jobs matching your filters/ }));
      expect(await screen.findByText("Estimated cost about $1.53")).toBeInTheDocument();
      expect(screen.getByText("40 already analyzed (instant)")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Score 140 jobs" }));
      await waitFor(() =>
        expect(onStart).toHaveBeenCalledWith({ kind: "filters", filters: FILTERS, view: "all" }, { maxCostCents: 152.4 })
      );
    });

    it("scores every unscored job of another tab, which no filter narrows", async () => {
      estimateBySelection();
      const { onStart } = renderDialog({ choices: choices({ view: "saved", filters: {} }) });

      fireEvent.click(await screen.findByRole("radio", { name: /^All unscored jobs in this tab/ }));
      expect(screen.getByRole("radio", { name: /^Outdated scores in this tab/ })).toBeInTheDocument();
      expect(await screen.findByText("Estimated cost about $1.53")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Score 140 jobs" }));
      await waitFor(() =>
        expect(onStart).toHaveBeenCalledWith({ kind: "filters", filters: {}, view: "saved" }, { maxCostCents: 152.4 })
      );
    });

    it("estimates the top N after a pause in typing, and waits for a valid number", async () => {
      jest.useFakeTimers();
      try {
        estimateBySelection();
        const { onStart } = renderDialog({ choices: choices() });
        await act(async () => {
          await jest.advanceTimersByTimeAsync(0);
        });
        const field = screen.getByRole("textbox", { name: "Number of jobs" });

        fireEvent.focus(field);
        expect(screen.getByRole("radio", { name: "Top unscored jobs by relevance" })).toBeChecked();
        await act(async () => {
          await jest.advanceTimersByTimeAsync(0);
        });
        expect(mockEstimate).toHaveBeenLastCalledWith({ kind: "top", n: 25, filters: FILTERS, view: "all" });

        fireEvent.change(field, { target: { value: "0" } });
        expect(screen.getByText("Choose a number from 1 to 200.")).toBeInTheDocument();
        // Never "Score 25 jobs" for a number that is not valid.
        expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();

        fireEvent.change(field, { target: { value: "6" } });
        fireEvent.change(field, { target: { value: "60" } });
        // The estimate on screen is for 25 jobs: it is dimmed, and Score waits for the new one.
        expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();
        expect(screen.getByRole("status")).toHaveTextContent("Updating the estimate");
        const estimate = () => screen.getByText(/^Estimated cost/).parentElement?.parentElement as HTMLElement;
        expect(estimate()).toHaveStyle({ opacity: "0.5" });
        const calls = mockEstimate.mock.calls.length;
        await act(async () => {
          await jest.advanceTimersByTimeAsync(TOP_ESTIMATE_DEBOUNCE_MS - 1);
        });
        expect(mockEstimate).toHaveBeenCalledTimes(calls);
        await act(async () => {
          await jest.advanceTimersByTimeAsync(1);
        });
        expect(mockEstimate).toHaveBeenCalledTimes(calls + 1);
        expect(mockEstimate).toHaveBeenLastCalledWith({ kind: "top", n: 60, filters: FILTERS, view: "all" });
        expect(estimate()).toHaveStyle({ opacity: "1" });

        fireEvent.click(screen.getByRole("button", { name: "Score 60 jobs" }));
        await act(async () => {
          await jest.advanceTimersByTimeAsync(0);
        });
        expect(onStart).toHaveBeenCalledWith({ kind: "top", n: 60, filters: FILTERS, view: "all" }, { maxCostCents: 72 });
      } finally {
        jest.useRealTimers();
      }
    });

    it("opens on Top N with what auto-score left, with that search's filters", async () => {
      estimateBySelection();
      const preset = { kind: "top" as const, n: 7, filters: { remote: false }, view: "all" as const };
      const { onStart } = renderDialog({ choices: choices({ preset, view: "saved" }) });

      expect(screen.getByRole("radio", { name: "Top unscored jobs by relevance" })).toBeChecked();
      expect(screen.getByRole("textbox", { name: "Number of jobs" })).toHaveValue("7");
      expect(screen.getByText("Uses the filters of your latest search.")).toBeInTheDocument();
      expect(mockEstimate).toHaveBeenCalledWith(preset);

      fireEvent.click(await screen.findByRole("button", { name: "Score 7 jobs" }));
      await waitFor(() => expect(onStart).toHaveBeenCalledWith(preset, { maxCostCents: 8.4 }));
    });

    it("notes the free scores' cap on the top N, never N itself", async () => {
      mockEstimate.mockImplementation(async (selection) =>
        selection.kind === "top"
          ? { ...topEstimate(12), free: true, freeScoresLeft: 12, cap: 12, estimatedCostCents: 0 }
          : filtersEstimate
      );
      const preset = { kind: "top" as const, n: 40, filters: {}, view: "all" as const };
      const { unmount } = renderDialog({ choices: choices({ preset }) });
      expect(await screen.findByText("Your free scores cover 12 jobs of these. Score the rest after.")).toBeInTheDocument();
      unmount();

      mockEstimate.mockImplementation(async (selection) => (selection.kind === "top" ? topEstimate(7) : filtersEstimate));
      renderDialog({ choices: choices({ preset: { ...preset, n: 7 } }) });
      expect(await screen.findByRole("button", { name: "Score 7 jobs" })).toBeEnabled();
      expect(screen.queryByText(/Only the first|free scores cover/)).not.toBeInTheDocument();
    });

    it("starts on the filters when the page has no unscored job", async () => {
      estimateBySelection();
      renderDialog({ choices: choices({ pagePostingIds: [] }) });

      expect(screen.getByRole("radio", { name: "Unscored jobs on this page (0)" })).toBeDisabled();
      expect(screen.getByRole("radio", { name: /^All unscored jobs matching your filters/ })).toBeChecked();
      expect(await screen.findByRole("radio", { name: "All unscored jobs matching your filters (140)" })).toBeChecked();
      // The filters' own estimate, and the count of the outdated scores matching them.
      expect(await screen.findByRole("radio", { name: "Outdated scores matching your filters (7)" })).not.toBeChecked();
      expect(mockEstimate).toHaveBeenCalledTimes(2);
      expect(mockEstimate).toHaveBeenCalledWith({ kind: "outdated", filters: FILTERS, view: "all" });
    });

    it("offers the outdated scores with their count, and re-scores them only with the estimate the user confirms", async () => {
      estimateBySelection();
      const { onStart } = renderDialog({ choices: choices() });

      const outdated = await screen.findByRole("radio", { name: "Outdated scores matching your filters (7)" });
      expect(outdated).toBeEnabled();
      fireEvent.click(outdated);
      expect(outdated).toBeChecked();
      expect(await screen.findByRole("button", { name: "Score 7 jobs" })).toBeEnabled();
      expect(screen.getByText("7 already scored")).toBeInTheDocument();
      expect(screen.getByText("Scoring again replaces the previous result.")).toBeInTheDocument();
      expect(screen.getByText("Estimated cost about $0.11")).toBeInTheDocument();
      // Paid like any run: nothing says free.
      expect(screen.queryByText(/free/i)).not.toBeInTheDocument();
      expect(onStart).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Score 7 jobs" }));
      await waitFor(() =>
        expect(onStart).toHaveBeenCalledWith({ kind: "outdated", filters: FILTERS, view: "all" }, { maxCostCents: 10.5 })
      );
    });

    it("counts and re-scores only the outdated scores the filters and the tab show, tiers included", async () => {
      const filters = { ...FILTERS, matchTiers: ["strong" as const, "moderate" as const] };
      // The server's count follows the filters and the view it is sent.
      mockEstimate.mockImplementation(async (selection) => {
        if (selection.kind !== "outdated") return { ...paidEstimate, selectedJobs: 2, totalJobs: 2 };
        const followed = selection.view === "all" && selection.filters?.matchTiers?.join() === "strong,moderate";
        const count = followed ? 3 : 7;
        return { ...outdatedEstimate, matchingJobs: count, selectedJobs: count, totalJobs: count, estimatedCostCents: count * 1.5 };
      });
      const { onStart } = renderDialog({ choices: choices({ filters, view: "all" }) });

      const outdated = await screen.findByRole("radio", { name: "Outdated scores matching your filters (3)" });
      expect(mockEstimate).toHaveBeenCalledWith({ kind: "outdated", filters, view: "all" });
      fireEvent.click(outdated);
      fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
      await waitFor(() => expect(onStart).toHaveBeenCalledWith({ kind: "outdated", filters, view: "all" }, { maxCostCents: 4.5 }));
    });

    it("keeps the outdated choice in view but disabled while there is no outdated score", async () => {
      estimateBySelection();
      const empty = { ...outdatedEstimate, matchingJobs: 0, selectedJobs: 0, totalJobs: 0 };
      mockEstimate.mockImplementation(async (selection) =>
        selection.kind === "outdated" ? empty : { ...paidEstimate, selectedJobs: 2, totalJobs: 2 }
      );
      renderDialog({ choices: choices() });

      expect(await screen.findByRole("radio", { name: "Outdated scores matching your filters (0)" })).toBeDisabled();
    });

    it("says the jobs and their cost once the estimate settles, and keeps the field out of the radio's label", async () => {
      estimateBySelection();
      renderDialog({ choices: choices() });

      expect(await screen.findByRole("button", { name: "Score 2 jobs" })).toBeEnabled();
      expect(screen.getByRole("status")).toHaveTextContent("Score 2 jobs, estimated cost about $0.05");
      const field = screen.getByRole("textbox", { name: "Number of jobs" });
      expect(field.closest("label")).toBeNull();
      // The words after the field still choose Top N.
      fireEvent.click(screen.getByText("unscored jobs by relevance"));
      expect(screen.getByRole("radio", { name: "Top unscored jobs by relevance" })).toBeChecked();
    });

    it("keeps the previous estimate dimmed while the next one loads, and lets Cancel close meanwhile", async () => {
      mockEstimate.mockImplementation((selection) =>
        selection.kind === "ids"
          ? Promise.resolve({ ...paidEstimate, selectedJobs: 2, totalJobs: 2 })
          : new Promise<ScoreEstimate>(() => undefined)
      );
      const { onClose } = renderDialog({ choices: choices() });
      expect(await screen.findByRole("button", { name: "Score 2 jobs" })).toBeEnabled();

      fireEvent.click(screen.getByRole("radio", { name: /^All unscored jobs matching your filters/ }));
      // No collapse: the page's estimate stays, dimmed and not confirmable.
      const cost = screen.getByText("Estimated cost about $0.05");
      expect(cost.parentElement?.parentElement).toHaveStyle({ opacity: "0.5" });
      expect(screen.queryByText("Estimating the cost...")).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Updating the estimate");
      expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();

      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("stops waiting when Top N turns invalid while its estimate loads, so the dialog can still close", async () => {
      mockEstimate.mockImplementation((selection) =>
        selection.kind === "top"
          ? new Promise<ScoreEstimate>(() => undefined)
          : Promise.resolve(selection.kind === "filters" ? filtersEstimate : { ...paidEstimate, selectedJobs: 2 })
      );
      const { onClose } = renderDialog({ choices: choices() });
      expect(await screen.findByRole("button", { name: "Score 2 jobs" })).toBeEnabled();

      const field = screen.getByRole("textbox", { name: "Number of jobs" });
      fireEvent.focus(field);
      await waitFor(() => expect(mockEstimate).toHaveBeenLastCalledWith({ kind: "top", n: 25, filters: FILTERS, view: "all" }));
      fireEvent.change(field, { target: { value: "0" } });

      expect(screen.getByText("Choose a number from 1 to 200.")).toBeInTheDocument();
      expect(screen.getByText("Estimated cost about $0.05")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();
      const dialog = screen.getByRole("dialog", { name: "Score jobs" });
      fireEvent.keyDown(dialog, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("never confirms the estimate a failed start was for again, and keeps its warning for the next one", async () => {
      jest.useFakeTimers();
      try {
        let topCalls = 0;
        mockEstimate.mockImplementation(async (selection) => {
          if (selection.kind === "filters") return filtersEstimate;
          if (selection.kind === "outdated") return outdatedEstimate;
          if (selection.kind !== "top") return { ...paidEstimate, selectedJobs: 2, totalJobs: 2 };
          topCalls += 1;
          // The estimate loaded after the failed start is still on its way when N is cleared.
          if (topCalls === 2) return new Promise<ScoreEstimate>(() => undefined);
          return topEstimate(selection.n);
        });
        const onStart = jest.fn(() => Promise.reject(apiError(500, "Internal server error")));
        renderDialog({ choices: choices(), onStart });
        await act(async () => {
          await jest.advanceTimersByTimeAsync(0);
        });
        const field = screen.getByRole("textbox", { name: "Number of jobs" });
        fireEvent.focus(field);
        await act(async () => {
          await jest.advanceTimersByTimeAsync(0);
        });
        fireEvent.click(screen.getByRole("button", { name: "Score 25 jobs" }));
        await act(async () => {
          await jest.advanceTimersByTimeAsync(0);
        });
        expect(topCalls).toBe(2);

        // Cleared and typed again: that estimate stays dimmed and Score waits for a new one.
        fireEvent.change(field, { target: { value: "" } });
        fireEvent.change(field, { target: { value: "25" } });
        expect(screen.getByText("Estimated cost about $0.30")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();
        expect(screen.queryByRole("button", { name: "Score 25 jobs" })).not.toBeInTheDocument();

        await act(async () => {
          await jest.advanceTimersByTimeAsync(TOP_ESTIMATE_DEBOUNCE_MS);
        });
        expect(topCalls).toBe(3);
        expect(screen.getByText("The scoring may have started. Check your results before retrying.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Score 25 jobs" })).toBeEnabled();
        expect(onStart).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });

    it("keeps \"The cost changed\" with the choice it was about", async () => {
      let idsCalls = 0;
      mockEstimate.mockImplementation((selection) => {
        if (selection.kind === "filters") return Promise.resolve(filtersEstimate);
        idsCalls += 1;
        // The page's estimate after the refused start is still on its way when the user switches.
        return idsCalls === 1
          ? Promise.resolve({ ...paidEstimate, selectedJobs: 2, totalJobs: 2 })
          : new Promise<ScoreEstimate>(() => undefined);
      });
      const onStart = jest.fn(() =>
        Promise.reject(
          apiError(409, { statusCode: 409, code: "ESTIMATE_CHANGED", message: "changed", details: { estimatedCostCents: 6 } })
        )
      );
      renderDialog({ choices: choices(), onStart });

      fireEvent.click(await screen.findByRole("button", { name: "Score 2 jobs" }));
      await waitFor(() => expect(idsCalls).toBe(2));
      fireEvent.click(screen.getByRole("radio", { name: /^All unscored jobs matching your filters/ }));

      expect(await screen.findByText("Estimated cost about $1.53")).toBeInTheDocument();
      expect(screen.queryByText("The cost changed. Check the new estimate.")).not.toBeInTheDocument();
      expect(onStart).toHaveBeenCalledTimes(1);
    });

    it("offers no Try again while Top N holds no valid number", async () => {
      mockEstimate.mockImplementation(async (selection) => {
        if (selection.kind === "top") throw apiError(500, "Internal server error");
        return selection.kind === "filters" ? filtersEstimate : { ...paidEstimate, selectedJobs: 2, totalJobs: 2 };
      });
      renderDialog({ choices: choices({ preset: { kind: "top", n: 10, filters: FILTERS, view: "all" } }) });

      expect(await screen.findByRole("button", { name: "Try again" })).toBeEnabled();
      const field = screen.getByRole("textbox", { name: "Number of jobs" });
      fireEvent.change(field, { target: { value: "abc" } });
      expect(screen.getByRole("button", { name: "Try again" })).toBeDisabled();
      fireEvent.change(field, { target: { value: "10" } });
      expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    });

    it("drops a pending Top N estimate when Score is clicked, so nothing replaces the start", async () => {
      jest.useFakeTimers();
      try {
        estimateBySelection();
        let finishStart: () => void = () => undefined;
        const onStart = jest.fn(() => new Promise<void>((resolve) => (finishStart = resolve)));
        const { onClose } = renderDialog({ choices: choices(), onStart });
        await act(async () => {
          await jest.advanceTimersByTimeAsync(0);
        });
        const field = screen.getByRole("textbox", { name: "Number of jobs" });
        fireEvent.focus(field);
        await act(async () => {
          await jest.advanceTimersByTimeAsync(0);
        });
        expect(screen.getByRole("button", { name: "Score 25 jobs" })).toBeEnabled();

        // Typed away and back: the number on screen is the one estimated, and a new estimate waits for a pause.
        fireEvent.change(field, { target: { value: "2" } });
        fireEvent.change(field, { target: { value: "25" } });
        const estimates = mockEstimate.mock.calls.length;
        fireEvent.click(screen.getByRole("button", { name: "Score 25 jobs" }));
        await act(async () => {
          await jest.advanceTimersByTimeAsync(TOP_ESTIMATE_DEBOUNCE_MS * 2);
        });

        expect(mockEstimate).toHaveBeenCalledTimes(estimates);
        expect(screen.getByText("Starting...")).toBeInTheDocument();
        const score = screen.getByRole("button", { name: "Score 25 jobs" });
        expect(score).toBeDisabled();
        fireEvent.click(score);
        expect(onStart).toHaveBeenCalledTimes(1);
        expect(onStart).toHaveBeenCalledWith({ kind: "top", n: 25, filters: FILTERS, view: "all" }, { maxCostCents: 30 });

        await act(async () => {
          finishStart();
          await jest.advanceTimersByTimeAsync(0);
        });
        expect(onClose).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  it.each([
    ["a network error", Object.assign(new Error("Network Error: No response received"), { statusCode: 503 })],
    ["a 500", apiError(500, "Internal server error")],
    ["an error without a status", new Error("socket hang up")],
  ])("warns that %s may have started the run, and reloads the estimate", async (_label, error) => {
    mockEstimate
      .mockResolvedValueOnce(paidEstimate)
      .mockResolvedValueOnce({ ...paidEstimate, alreadyScoredJobs: 2 });
    const onStart = jest.fn(() => Promise.reject(error));
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));

    expect(
      await screen.findByText("The scoring may have started. Check your results before retrying.")
    ).toBeInTheDocument();
    expect(screen.getByText("2 already scored")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(2);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps the estimate and does not reload it for a known 4xx error", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const onStart = jest.fn(() =>
      Promise.reject(
        apiError(422, {
          statusCode: 422,
          code: "DESCRIPTION_TOO_SHORT",
          message: "raw backend text",
        })
      )
    );
    renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));

    // Never the backend's text.
    expect(
      await screen.findByText("This job only has a short description. Add its full description to score it.")
    ).toBeInTheDocument();
    expect(screen.queryByText("raw backend text")).not.toBeInTheDocument();
    expect(screen.getByText("Estimated cost about $0.05")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(1);
  });

  it("offers Try again when the estimate fails, without starting anything", async () => {
    mockEstimate.mockRejectedValueOnce(apiError(500, "boom")).mockResolvedValueOnce(paidEstimate);
    const { onStart } = renderDialog();

    expect(await screen.findByText("Could not estimate the cost. Please try again.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Estimated cost about $0.05")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(2);
    expect(onStart).not.toHaveBeenCalled();
  });

  const profileEmpty = () =>
    apiError(422, { statusCode: 422, code: "PROFILE_EMPTY", message: "raw backend text" });

  it("says to add the profile, with its link and no Try again, when the estimate finds it empty", async () => {
    mockEstimate.mockRejectedValueOnce(profileEmpty());
    const { onStart } = renderDialog();

    expect(await screen.findByText("Add your profile first: a score compares the job with it.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to my profile" })).toHaveAttribute("href", "/dashboard/profile");
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(screen.queryByText("raw backend text")).not.toBeInTheDocument();
    expect(onStart).not.toHaveBeenCalled();
  });

  it("says to add the profile when the start finds it empty", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const onStart = jest.fn(() => Promise.reject(profileEmpty()));
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));

    expect(await screen.findByText("Add your profile first: a score compares the job with it.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to my profile" })).toHaveAttribute("href", "/dashboard/profile");
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ["several jobs", POSTING_IDS, "These jobs are no longer in your list."],
    ["one job", ["posting-a"], "This job is no longer in your list."],
  ])("says when %s left the list, without a Try again that cannot help", async (_label, postingIds, message) => {
    mockEstimate.mockRejectedValueOnce(
      apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Job not found" })
    );
    const { onStart } = renderDialog({ postingIds });

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
    expect(onStart).not.toHaveBeenCalled();
  });

  it.each([
    ["several jobs", POSTING_IDS, "These jobs are no longer in your list.", "Score 3 jobs"],
    ["one job", ["posting-a"], "This job is no longer in your list.", "Score 1 job"],
  ])("says when %s left the list at the start, and offers no Score again", async (_label, postingIds, message, score) => {
    mockEstimate.mockResolvedValueOnce({ ...paidEstimate, totalJobs: postingIds.length, selectedJobs: postingIds.length });
    const onStart = jest.fn(() =>
      Promise.reject(apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Job not found" }))
    );
    renderDialog({ postingIds, onStart });

    fireEvent.click(await screen.findByRole("button", { name: score }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Score / })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("does not estimate while closed", () => {
    renderDialog({ open: false });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockEstimate).not.toHaveBeenCalled();
  });

  it("Cancel closes without starting", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const { onStart, onClose } = renderDialog();

    await screen.findByText("Estimated cost about $0.05");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });
});
