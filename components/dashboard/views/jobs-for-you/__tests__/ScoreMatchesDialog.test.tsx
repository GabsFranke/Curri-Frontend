import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { estimateMatchRun, putPostingDescription } from "@/lib/api/jobs";
import type { MatchEstimate } from "@/types/jobs.types";
import ScoreMatchesDialog, { type ScoreMatchesDialogProps } from "../components/ScoreMatchesDialog";

jest.mock("@/lib/api/jobs", () => ({ estimateMatchRun: jest.fn(), putPostingDescription: jest.fn() }));

const mockEstimate = estimateMatchRun as jest.MockedFunction<typeof estimateMatchRun>;
const mockPutDescription = putPostingDescription as jest.MockedFunction<typeof putPostingDescription>;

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

const ADD_DESCRIPTION = "Add the full job description (optional)";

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
    // The shell's Close and Escape wait too.
    const dialog = screen.getByRole("dialog", { name: "Score 3 jobs" });
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: "Escape" });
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

  it("keeps the notice when the estimate fails, and after Try again", async () => {
    const notice = "Your free match is no longer available. Review the cost before scoring.";
    mockEstimate.mockRejectedValueOnce(apiError(500, "boom")).mockResolvedValueOnce(paidEstimate);
    renderDialog({ notice });

    expect(await screen.findByText("Could not estimate the cost. Please try again.")).toBeInTheDocument();
    expect(screen.getByText(notice)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(screen.getByText(notice)).toBeInTheDocument();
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

    // The free match became available after the estimate: never the backend's text.
    expect(
      await screen.findByText("Your free match is now available. Close this window and score again to use it.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Too many jobs")).not.toBeInTheDocument();
    expect(screen.getByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(1);
  });

  it("offers Try again when the estimate fails, without starting anything", async () => {
    mockEstimate.mockRejectedValueOnce(apiError(500, "boom")).mockResolvedValueOnce(paidEstimate);
    const { onStart } = renderDialog();

    expect(await screen.findByText("Could not estimate the cost. Please try again.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(mockEstimate).toHaveBeenCalledTimes(2);
    expect(onStart).not.toHaveBeenCalled();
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
    mockEstimate.mockResolvedValueOnce({ ...paidEstimate, totalJobs: postingIds.length });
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

    await screen.findByText("Estimated cost ~$0.045");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });

  describe("short descriptions", () => {
    const FULL_TEXT = "We are looking for a frontend engineer. ".repeat(6);
    const single = (estimate: MatchEstimate) => ({ ...estimate, totalJobs: 1, cachedJobs: 1, uncachedJobs: 0 });
    const SAVED_STATE = {
      firstFoundAt: "2026-10-01T00:00:00.000Z",
      lastFoundAt: "2026-10-01T00:00:00.000Z",
      seenAt: null,
      savedAt: null,
      hiddenAt: null,
      appliedAt: null,
      tailoredCvId: null,
      hasCustomDescription: true,
    };

    it("offers to paste the full text of a single short job, saves it, then asks to confirm the new estimate", async () => {
      mockEstimate
        .mockResolvedValueOnce(single(paidEstimate))
        .mockResolvedValueOnce({ ...single(paidEstimate), cachedJobs: 0, uncachedJobs: 1, estimatedCostCents: 1.5 });
      mockPutDescription.mockResolvedValue({ postingId: "posting-a", state: SAVED_STATE });
      const { onStart, onClose } = renderDialog({ postingIds: ["posting-a"], shortDescriptionIds: ["posting-a"] });

      expect(await screen.findByText("1 already analyzed (instant)")).toBeInTheDocument();
      expect(screen.getByText(/This job only has a short description/)).toBeInTheDocument();
      // Collapsed behind a link that opens the field in place.
      expect(screen.queryByRole("textbox", { name: "Full description (optional)" })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: ADD_DESCRIPTION }));
      const field = screen.getByRole("textbox", { name: "Full description (optional)" });
      expect(field).toHaveFocus();
      expect(screen.getByRole("button", { name: "Score 1 job" })).toBeEnabled();

      fireEvent.change(field, { target: { value: "Too short" } });
      fireEvent.click(screen.getByRole("button", { name: "Save and update the estimate" }));
      expect(screen.getByText("Paste at least 200 characters (9 so far).")).toBeInTheDocument();
      expect(mockPutDescription).not.toHaveBeenCalled();

      fireEvent.change(field, { target: { value: `  ${FULL_TEXT}  ` } });
      fireEvent.click(screen.getByRole("button", { name: "Save and update the estimate" }));

      expect(await screen.findByText("Full description saved. Check the new estimate, then score.")).toBeInTheDocument();
      expect(mockPutDescription).toHaveBeenCalledWith("posting-a", FULL_TEXT.trim());
      expect(await screen.findByText("Estimated cost ~$0.015")).toBeInTheDocument();
      expect(mockEstimate).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("textbox", { name: "Full description (optional)" })).not.toBeInTheDocument();
      expect(onStart).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Score 1 job" }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onStart).toHaveBeenCalledWith(["posting-a"], {});
    });

    it("keeps the pasted text, announces why when saving fails, and estimates again", async () => {
      mockEstimate.mockResolvedValueOnce(single(paidEstimate)).mockResolvedValueOnce(single(paidEstimate));
      mockPutDescription.mockRejectedValue(
        apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "This job is no longer in your list." })
      );
      const { onStart } = renderDialog({ postingIds: ["posting-a"], shortDescriptionIds: ["posting-a"] });

      fireEvent.click(await screen.findByRole("button", { name: ADD_DESCRIPTION }));
      const field = screen.getByRole("textbox", { name: "Full description (optional)" });
      fireEvent.change(field, { target: { value: FULL_TEXT } });
      fireEvent.click(screen.getByRole("button", { name: "Save and update the estimate" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("This job is no longer in your list.");
      expect(field).toHaveValue(FULL_TEXT);
      await waitFor(() => expect(mockEstimate).toHaveBeenCalledTimes(2));
      expect(screen.queryByText(/Full description saved/)).not.toBeInTheDocument();
      expect(onStart).not.toHaveBeenCalled();
    });

    it("estimates again before Score after a save whose outcome is unknown", async () => {
      let resolveEstimate: (estimate: MatchEstimate) => void = () => undefined;
      mockEstimate
        .mockResolvedValueOnce(single(paidEstimate))
        .mockReturnValueOnce(new Promise<MatchEstimate>((resolve) => (resolveEstimate = resolve)));
      mockPutDescription.mockRejectedValue(apiError(503, "Service unavailable"));
      const { onStart, onClose } = renderDialog({ postingIds: ["posting-a"], shortDescriptionIds: ["posting-a"] });

      fireEvent.click(await screen.findByRole("button", { name: ADD_DESCRIPTION }));
      const field = screen.getByRole("textbox", { name: "Full description (optional)" });
      fireEvent.change(field, { target: { value: FULL_TEXT } });
      fireEvent.click(screen.getByRole("button", { name: "Save and update the estimate" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "The description may not have been saved. The estimate was loaded again; save it again to be sure."
      );
      // The excerpt-based estimate is gone: nothing can be scored until the new one arrives.
      fireEvent.change(field, { target: { value: "" } });
      expect(await screen.findByText("Estimating the cost...")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^Score \d+ jobs?/ })).toBeDisabled();

      resolveEstimate({ ...single(paidEstimate), cachedJobs: 0, uncachedJobs: 1, estimatedCostCents: 1.5 });
      expect(await screen.findByText("Estimated cost ~$0.015")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Score 1 job" }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onStart).toHaveBeenCalledWith(["posting-a"], {});
    });

    it("still says the description was saved when the new estimate fails", async () => {
      mockEstimate.mockResolvedValueOnce(single(paidEstimate)).mockRejectedValueOnce(apiError(500, "boom"));
      mockPutDescription.mockResolvedValue({ postingId: "posting-a", state: SAVED_STATE });
      renderDialog({ postingIds: ["posting-a"], shortDescriptionIds: ["posting-a"] });

      fireEvent.click(await screen.findByRole("button", { name: ADD_DESCRIPTION }));
      fireEvent.change(screen.getByRole("textbox", { name: "Full description (optional)" }), {
        target: { value: FULL_TEXT },
      });
      fireEvent.click(screen.getByRole("button", { name: "Save and update the estimate" }));

      expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
      expect(screen.getByText("Full description saved. Check the new estimate, then score.")).toBeInTheDocument();
    });

    it("counts only the short jobs that will be scored once the estimate caps them", async () => {
      mockEstimate.mockResolvedValueOnce({ ...paidEstimate, maxJobs: 2 });
      renderDialog({ shortDescriptionIds: ["posting-a", "posting-c"] });

      expect(
        await screen.findByText("1 job has a short description. Add its full text from the job panel for a better score.")
      ).toBeInTheDocument();
    });

    it("scores a short job without a pasted text when the field stays empty", async () => {
      mockEstimate.mockResolvedValueOnce(single(paidEstimate));
      const { onStart } = renderDialog({ postingIds: ["posting-a"], shortDescriptionIds: ["posting-a"] });

      fireEvent.click(await screen.findByRole("button", { name: "Score 1 job" }));
      await waitFor(() => expect(onStart).toHaveBeenCalledWith(["posting-a"], {}));
      expect(mockPutDescription).not.toHaveBeenCalled();
    });

    it("notes how many of several jobs have short descriptions, without a field", async () => {
      mockEstimate.mockResolvedValueOnce(paidEstimate);
      renderDialog({ shortDescriptionIds: ["posting-a", "posting-c", "elsewhere"] });

      expect(
        await screen.findByText(
          "2 jobs have short descriptions. Add their full text from the job panel for a better score."
        )
      ).toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: ADD_DESCRIPTION })).not.toBeInTheDocument();
    });

    it("says it for one job of several, and nothing without short descriptions", async () => {
      mockEstimate.mockResolvedValue(paidEstimate);
      const { unmount } = renderDialog({ shortDescriptionIds: ["posting-b"] });
      expect(
        await screen.findByText("1 job has a short description. Add its full text from the job panel for a better score.")
      ).toBeInTheDocument();
      unmount();

      renderDialog({ postingIds: ["posting-a"] });
      await screen.findByText("Estimated cost ~$0.045");
      expect(screen.queryByText(/short description/)).not.toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    });
  });
});
