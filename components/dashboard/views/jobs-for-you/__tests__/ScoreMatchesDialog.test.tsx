import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { estimateMatchRun } from "@/lib/api/jobs";
import type { MatchEstimate } from "@/types/jobs.types";
import ScoreMatchesDialog, { type ScoreMatchesDialogProps } from "../components/ScoreMatchesDialog";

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

const paidEstimate: MatchEstimate = {
  totalJobs: 3,
  cachedJobs: 1,
  uncachedJobs: 2,
  alreadyScoredJobs: 0,
  free: false,
  freeMatchUsed: true,
  freeMatchEligible: true,
  profileSectionsFilled: 5,
  maxJobs: 50,
  estimatedCostCents: 4.5,
  balanceCents: 500,
  sufficientBalance: true,
};

const freeEstimate: MatchEstimate = {
  ...paidEstimate,
  free: true,
  freeMatchUsed: false,
  maxJobs: 25,
  estimatedCostCents: 0,
};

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
    expect(screen.getByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledWith(POSTING_IDS);
    expect(onStart).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onStart).toHaveBeenCalledWith(POSTING_IDS, {});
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
    expect(onClose).not.toHaveBeenCalled();

    resolveStart();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("confirms a free estimate with expectFree and caps the postings at maxJobs", async () => {
    mockEstimate.mockResolvedValueOnce({ ...freeEstimate, maxJobs: 2 });
    const { onStart } = renderDialog();

    expect(await screen.findByText("Free (first match)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Score 2 jobs free" }));

    await waitFor(() => expect(onStart).toHaveBeenCalledWith(["posting-a", "posting-b"], { expectFree: true }));
  });

  it("shows the notice above the estimate", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    renderDialog({ notice: "Your free match could not be used for this search." });

    expect(await screen.findByText("Your free match could not be used for this search.")).toBeInTheDocument();
    expect(screen.getByText("Estimated cost ~$0.045")).toBeInTheDocument();
  });

  it("blocks confirm and links to billing when the balance is too low", async () => {
    mockEstimate.mockResolvedValueOnce({ ...paidEstimate, balanceCents: 1, sufficientBalance: false });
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

    expect(await screen.findByText("Required $1.50, available $0.50, short by $1.00.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(screen.getByRole("button", { name: "Score 3 jobs" })).toBeDisabled();
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(mockEstimate).toHaveBeenCalledTimes(1);
  });

  it("re-estimates as paid when the free match was lost (409 FREE_MATCH_UNAVAILABLE)", async () => {
    mockEstimate.mockResolvedValueOnce(freeEstimate).mockResolvedValueOnce(paidEstimate);
    const onStart = jest
      .fn<Promise<void>, Parameters<ScoreMatchesDialogProps["onStart"]>>()
      .mockRejectedValueOnce(freeMatchUnavailable())
      .mockResolvedValueOnce(undefined);
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs free" }));

    expect(
      await screen.findByText("Your free match is no longer available. Review the cost before scoring.")
    ).toBeInTheDocument();
    expect(screen.getByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onStart).toHaveBeenNthCalledWith(1, POSTING_IDS, { expectFree: true });
    expect(onStart).toHaveBeenNthCalledWith(2, POSTING_IDS, {});
  });

  it("sends expectFree from the prop until the server reports the free match unavailable", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate).mockResolvedValueOnce(paidEstimate);
    const onStart = jest
      .fn<Promise<void>, Parameters<ScoreMatchesDialogProps["onStart"]>>()
      .mockRejectedValueOnce(freeMatchUnavailable())
      .mockResolvedValueOnce(undefined);
    renderDialog({ onStart, expectFree: true });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
    expect(
      await screen.findByText("Your free match is no longer available. Review the cost before scoring.")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));

    await waitFor(() => expect(onStart).toHaveBeenCalledTimes(2));
    expect(onStart).toHaveBeenNthCalledWith(1, POSTING_IDS, { expectFree: true });
    expect(onStart).toHaveBeenNthCalledWith(2, POSTING_IDS, {});
  });

  it.each([
    [
      "an active match run (details.runId)",
      { runId: "match-9" },
      "Another scoring run is in progress. Its progress shows on the page; try again when it finishes.",
    ],
    [
      "a billed suggestion (no details.runId)",
      undefined,
      "AI search suggestions are being generated. Try again when they finish.",
    ],
  ])("explains a concurrent billed request, %s (409 MATCH_IN_PROGRESS), and lets the user retry", async (_label, details, message) => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const onStart = jest
      .fn<Promise<void>, Parameters<ScoreMatchesDialogProps["onStart"]>>()
      .mockRejectedValueOnce(
        apiError(409, { statusCode: 409, code: "MATCH_IN_PROGRESS", message: "Match in progress", details })
      )
      .mockResolvedValueOnce(undefined);
    const { onClose } = renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onStart).toHaveBeenCalledTimes(2);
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
        apiError(400, {
          statusCode: 400,
          code: "MATCH_LIMIT_EXCEEDED",
          message: "Too many jobs",
          details: { maxJobs: 2 },
        })
      )
    );
    renderDialog({ onStart });

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));

    expect(await screen.findByText("Too many jobs")).toBeInTheDocument();
    expect(screen.getByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(1);
  });

  it("offers Try again when the estimate fails, without starting anything", async () => {
    mockEstimate
      .mockRejectedValueOnce(apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Job not found" }))
      .mockResolvedValueOnce(paidEstimate);
    const { onStart } = renderDialog();

    expect(await screen.findByText("Job not found")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(2);
    expect(onStart).not.toHaveBeenCalled();
  });

  it("does not estimate while closed", () => {
    renderDialog({ open: false });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockEstimate).not.toHaveBeenCalled();
  });

  it("Cancel closes without starting", async () => {
    mockEstimate.mockResolvedValueOnce(paidEstimate);
    const { onStart, onClose } = renderDialog();

    await screen.findByText("Estimated cost ~$0.045");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });
});
