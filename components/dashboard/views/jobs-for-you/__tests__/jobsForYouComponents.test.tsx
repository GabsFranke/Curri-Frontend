import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as jobsApi from "@/lib/api/jobs";
import type { MatchEstimate, MatchResponse, SavedJobSearch, SuggestQueriesResponse } from "@/types/jobs.types";
import QueryEditor from "../components/QueryEditor";
import ScoreMatchesDialog from "../components/ScoreMatchesDialog";
import SavedSearchesMenu from "../components/SavedSearchesMenu";
import ScoreMatchesButton from "../components/ScoreMatchesButton";

jest.mock("@/lib/api/jobs");
jest.mock("@/store/billingStore", () => ({
  useBillingStore: { getState: () => ({ fetchBalance: jest.fn(() => Promise.resolve()) }) },
}));

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

const insufficientFunds = () =>
  apiError(402, {
    statusCode: 402,
    message: "Insufficient funds",
    error: "InsufficientFunds",
    details: { requiredCents: 150, availableCents: 50, shortfallCents: 100 },
  });

beforeEach(() => jest.clearAllMocks());

describe("QueryEditor", () => {
  const charge = { free: false, costCents: 12, promptTokens: 100, completionTokens: 20 };

  const renderEditor = (overrides: Partial<React.ComponentProps<typeof QueryEditor>> = {}) => {
    const props: React.ComponentProps<typeof QueryEditor> = {
      queries: ["React developer", "TypeScript"],
      onAdd: jest.fn(() => "added" as const),
      onRemove: jest.fn(),
      onSuggest: jest.fn(),
      onSearch: jest.fn(),
      aiQueries: ["TypeScript"],
      ...overrides,
    };
    render(<QueryEditor {...props} />);
    return props;
  };

  it("lists the queries, marks AI ones, and removes a query", () => {
    const props = renderEditor();
    const list = screen.getByRole("list", { name: "Search queries" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByTitle("AI suggestion")).toBeInTheDocument();

    fireEvent.click(screen.getByTitle("Remove React developer"));
    expect(props.onRemove).toHaveBeenCalledWith("React developer");
  });

  it("adds a query and shows why one was rejected", () => {
    const onAdd = jest
      .fn()
      .mockReturnValueOnce("added")
      .mockReturnValueOnce("duplicate");
    renderEditor({ onAdd });
    const input = screen.getByRole("textbox", { name: "New search" });

    fireEvent.change(input, { target: { value: "Node.js" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAdd).toHaveBeenCalledWith("Node.js");
    expect(input).toHaveValue("");

    fireEvent.change(input, { target: { value: "react developer" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(screen.getByText("That search is already in the list.")).toBeInTheDocument();
  });

  it("shows the cost of suggestions", async () => {
    const response: SuggestQueriesResponse = { suggestions: ["Staff engineer", "Tech lead"], charge };
    renderEditor({ onSuggest: jest.fn().mockResolvedValue(response) });
    fireEvent.click(screen.getByRole("button", { name: "Suggest more" }));
    expect(await screen.findByText("Added 2 suggestions (charged $0.12).")).toBeInTheDocument();
  });

  it("handles a 402 from suggestions with an add balance link", async () => {
    renderEditor({ onSuggest: jest.fn().mockRejectedValue(insufficientFunds()) });
    fireEvent.click(screen.getByRole("button", { name: "Suggest more" }));
    expect(await screen.findByText("Insufficient balance")).toBeInTheDocument();
    expect(screen.getByText("Required $1.50, available $0.50, short by $1.00.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
  });

  it("runs the search", () => {
    const props = renderEditor({ searchLabel: "Update search" });
    fireEvent.click(screen.getByRole("button", { name: "Update search" }));
    expect(props.onSearch).toHaveBeenCalled();
  });
});

describe("ScoreMatchesButton", () => {
  it("labels unscored jobs, or offers a re-score", () => {
    const { rerender } = render(<ScoreMatchesButton unscoredCount={3} pageCount={5} onClick={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Score 3 jobs" })).toBeEnabled();
    rerender(<ScoreMatchesButton unscoredCount={0} pageCount={5} onClick={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Re-score 5 jobs" })).toBeEnabled();
  });
});

describe("ScoreMatchesDialog", () => {
  const refs = [
    { source: "fixture", jobId: "a" },
    { source: "fixture", jobId: "b" },
    { source: "fixture", jobId: "c" },
  ];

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

  const matchResponse: MatchResponse = {
    matches: [],
    skipped: [{ source: "fixture", jobId: "c", reason: "EXTRACTION_FAILED" }],
    charge: { free: false, costCents: 4.2, promptTokens: 900, completionTokens: 120, jobsMatched: 2, cachedJobs: 1 },
  };

  it("shows cached vs uncached counts and the estimated cost, then scores on confirm", async () => {
    api.estimateMatch.mockResolvedValueOnce(paidEstimate);
    api.matchJobs.mockResolvedValueOnce(matchResponse);
    const onScored = jest.fn();
    render(<ScoreMatchesDialog open refs={refs} onClose={jest.fn()} onScored={onScored} />);

    expect(await screen.findByText("1 already analyzed (instant)")).toBeInTheDocument();
    expect(screen.getByText("2 need analysis")).toBeInTheDocument();
    expect(screen.getByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(api.estimateMatch).toHaveBeenCalledWith(refs);

    fireEvent.click(screen.getByRole("button", { name: "Score 3 jobs" }));
    await waitFor(() => expect(onScored).toHaveBeenCalledWith(matchResponse));
    expect(api.matchJobs).toHaveBeenCalledWith(refs, {});
    expect(await screen.findByText("1 skipped (could not be analyzed).")).toBeInTheDocument();
    expect(screen.getByText("Charged $0.042.")).toBeInTheDocument();
  });

  it("confirms a free estimate with expectFree and caps refs at maxJobs", async () => {
    api.estimateMatch.mockResolvedValueOnce({
      ...paidEstimate,
      free: true,
      freeMatchUsed: false,
      maxJobs: 2,
      estimatedCostCents: 0,
    });
    api.matchJobs.mockResolvedValueOnce({ ...matchResponse, charge: { ...matchResponse.charge, free: true, costCents: 0 } });
    render(<ScoreMatchesDialog open refs={refs} onClose={jest.fn()} onScored={jest.fn()} />);

    expect(await screen.findByText("Free (first match)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Score 2 jobs free" }));
    await waitFor(() => expect(api.matchJobs).toHaveBeenCalledWith(refs.slice(0, 2), { expectFree: true }));
    expect(await screen.findByText("This was your free match.")).toBeInTheDocument();
  });

  it("blocks confirm and links to billing when the balance is too low", async () => {
    api.estimateMatch.mockResolvedValueOnce({ ...paidEstimate, balanceCents: 1, sufficientBalance: false });
    render(<ScoreMatchesDialog open refs={refs} onClose={jest.fn()} onScored={jest.fn()} />);

    expect(await screen.findByText("Insufficient balance")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(screen.getByRole("button", { name: "Score 3 jobs" })).toBeDisabled();
  });

  it("shows required, available and shortfall on a 402 from match", async () => {
    api.estimateMatch.mockResolvedValueOnce(paidEstimate);
    api.matchJobs.mockRejectedValueOnce(insufficientFunds());
    const onScored = jest.fn();
    render(<ScoreMatchesDialog open refs={refs} onClose={jest.fn()} onScored={onScored} />);

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs" }));
    expect(await screen.findByText("Required $1.50, available $0.50, short by $1.00.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(onScored).not.toHaveBeenCalled();
    expect(api.matchJobs).toHaveBeenCalledTimes(1);
  });

  it("re-estimates when the free match was lost", async () => {
    api.estimateMatch
      .mockResolvedValueOnce({ ...paidEstimate, free: true, estimatedCostCents: 0 })
      .mockResolvedValueOnce(paidEstimate);
    api.matchJobs.mockRejectedValueOnce(apiError(409, { code: "FREE_MATCH_UNAVAILABLE", message: "used" }));
    render(<ScoreMatchesDialog open refs={refs} onClose={jest.fn()} onScored={jest.fn()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Score 3 jobs free" }));
    expect(
      await screen.findByText("Your free match is no longer available. Review the cost before scoring.")
    ).toBeInTheDocument();
    expect(screen.getByText("Estimated cost ~$0.045")).toBeInTheDocument();
    expect(api.estimateMatch).toHaveBeenCalledTimes(2);
    expect(api.matchJobs).toHaveBeenCalledTimes(1);
  });
});

describe("SavedSearchesMenu", () => {
  const saved: SavedJobSearch = {
    id: "s1",
    name: "Frontend roles",
    queries: ["React", "Vue"],
    filters: { remote: true },
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  };

  const renderMenu = (overrides: Partial<React.ComponentProps<typeof SavedSearchesMenu>> = {}) => {
    const props: React.ComponentProps<typeof SavedSearchesMenu> = {
      savedSearches: [saved],
      canSave: true,
      defaultName: "React",
      onSave: jest.fn(() => Promise.resolve()),
      onLoad: jest.fn(),
      onDelete: jest.fn(),
      ...overrides,
    };
    render(<SavedSearchesMenu {...props} />);
    return props;
  };

  it("saves the current search under a name", async () => {
    const props = renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Save current search" }));
    const name = screen.getByRole("textbox", { name: "Name" });
    expect(name).toHaveValue("React");
    fireEvent.change(name, { target: { value: "My search" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(props.onSave).toHaveBeenCalledWith("My search"));
  });

  it("shows the limit error and keeps the dialog open", async () => {
    renderMenu({
      onSave: jest.fn().mockRejectedValue(apiError(409, { code: "SAVED_SEARCHES_LIMIT", message: "limit" })),
    });
    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Save current search" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("You can keep up to 20 saved searches. Delete one first.")).toBeInTheDocument();
  });

  it("loads a saved search and deletes one after confirmation", () => {
    const props = renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Frontend roles/ }));
    expect(props.onLoad).toHaveBeenCalledWith(saved);

    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete saved search Frontend roles" }));
    expect(props.onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(props.onDelete).toHaveBeenCalledWith(saved);
  });
});
