import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type {
  FeedCounts,
  MatchRun,
  SavedJobSearch,
  SearchDraft,
  SearchRun,
  SearchStatus,
  SuggestQueriesResponse,
} from "@/types/jobs.types";
import ActionBar, { UPDATED_AGO_TICK_MS, getRefreshLabel } from "../components/ActionBar";
import FirstTimeCTA from "../components/FirstTimeCTA";
import QueryEditor from "../components/QueryEditor";
import RunProgressBanner, { FREE_MATCH_SEARCH_NOTE, getFreeMatchNotice } from "../components/RunProgressBanner";
import SavedSearchesMenu from "../components/SavedSearchesMenu";
import SavedSearchesTab from "../components/SavedSearchesTab";
import ScoreMatchesButton from "../components/ScoreMatchesButton";
import StatusViewTabs, { statusViewTabId } from "../components/StatusViewTabs";

// ScoreMatchesDialog is covered by ScoreMatchesDialog.test.tsx (FE-v2-4).

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

const insufficientFunds = () =>
  apiError(402, {
    statusCode: 402,
    message: "Insufficient funds",
    error: "InsufficientFunds",
    details: { requiredCents: 150, availableCents: 50, shortfallCents: 100 },
  });

const makeDraft = (overrides: Partial<SearchDraft> = {}): SearchDraft => ({
  queries: [],
  filters: {},
  sort: "found",
  aiQueryKeys: [],
  updatedAt: null,
  providerRequests: 0,
  ...overrides,
});

const makeSearchRun = (overrides: Partial<SearchRun> = {}): SearchRun => ({
  id: "search-1",
  status: "completed",
  queries: ["React", "TypeScript"],
  filters: {},
  refresh: false,
  providerCalls: 2,
  postingsFound: 12,
  newPostings: 5,
  failures: [],
  error: null,
  freeMatch: null,
  createdAt: "2026-10-08T10:00:00.000Z",
  startedAt: "2026-10-08T10:00:01.000Z",
  finishedAt: "2026-10-08T10:00:09.000Z",
  ...overrides,
});

const makeMatchRun = (overrides: Partial<MatchRun> = {}): MatchRun => ({
  id: "match-1",
  status: "running",
  free: false,
  postingIds: ["p1", "p2", "p3", "p4"],
  total: 4,
  scored: 1,
  skipped: [],
  charge: null,
  error: null,
  createdAt: "2026-10-08T10:00:00.000Z",
  startedAt: "2026-10-08T10:00:01.000Z",
  finishedAt: null,
  ...overrides,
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
      isAi: (query) => query === "TypeScript",
      ...overrides,
    };
    render(<QueryEditor {...props} />);
    return props;
  };

  it("lists the queries, marks AI ones from isAi, and removes a query", () => {
    const props = renderEditor();
    const list = screen.getByRole("list", { name: "Search queries" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getAllByTitle("AI suggestion")).toHaveLength(1);

    fireEvent.click(screen.getByTitle("Remove React developer"));
    expect(props.onRemove).toHaveBeenCalledWith("React developer");
  });

  it("adds a query and shows why one was rejected, including a draft that is still loading", () => {
    const onAdd = jest
      .fn()
      .mockReturnValueOnce("added")
      .mockReturnValueOnce("duplicate")
      .mockReturnValueOnce("not-ready");
    renderEditor({ onAdd });
    const input = screen.getByRole("textbox", { name: "New search" });

    fireEvent.change(input, { target: { value: "Node.js" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAdd).toHaveBeenCalledWith("Node.js");
    expect(input).toHaveValue("");

    fireEvent.change(input, { target: { value: "react developer" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(screen.getByText("That search is already in the list.")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "Go" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(screen.getByText("Your searches are still loading. Try again in a moment.")).toBeInTheDocument();
  });

  it("shows the cost of suggestions", async () => {
    const response: SuggestQueriesResponse = {
      suggestions: ["Staff engineer", "Tech lead"],
      charge,
      draft: makeDraft({ queries: ["React developer", "TypeScript", "Staff engineer", "Tech lead"] }),
    };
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

  it("shows a visible billing note for Suggest more and links it to the button", () => {
    renderEditor();
    expect(screen.getByText("Uses AI credits")).toBeVisible();
    expect(screen.getByRole("button", { name: "Suggest more" })).toHaveAccessibleDescription("Uses AI credits");
  });

  it.each([
    ["scoring runs (details.runId)", { runId: "match-9" }, "Wait for scoring to finish, then try again."],
    [
      "another suggestion runs (no details.runId)",
      undefined,
      "Suggestions are already being generated. Try again in a moment.",
    ],
  ])("asks to wait while %s (409 MATCH_IN_PROGRESS from suggestions)", async (_label, details, message) => {
    renderEditor({
      onSuggest: jest.fn().mockRejectedValue(
        apiError(409, { statusCode: 409, code: "MATCH_IN_PROGRESS", message: "Match in progress", details })
      ),
    });
    fireEvent.click(screen.getByRole("button", { name: "Suggest more" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText("Match in progress")).not.toBeInTheDocument();
  });

  it("runs the search", () => {
    const props = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(props.onSearch).toHaveBeenCalled();
  });

  it("disables Search while a search runs", () => {
    renderEditor({ searching: true });
    expect(screen.getByRole("button", { name: "Searching..." })).toBeDisabled();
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

describe("ActionBar", () => {
  const renderBar = (overrides: Partial<React.ComponentProps<typeof ActionBar>> = {}) => {
    const props: React.ComponentProps<typeof ActionBar> = {
      total: 12,
      sort: "found",
      onSortChange: jest.fn(),
      age: "default",
      onAgeChange: jest.fn(),
      onRefresh: jest.fn(),
      ...overrides,
    };
    render(<ActionBar {...props} />);
    return props;
  };

  it("shows the total, when the inbox was updated and the refresh cost hint", () => {
    const props = renderBar({
      updatedAt: "2026-10-08T09:55:00.000Z",
      now: new Date("2026-10-08T10:00:00.000Z"),
      providerRequests: 3,
    });
    expect(screen.getByText("12 jobs")).toBeInTheDocument();
    expect(screen.getByText("Updated 5 minutes ago")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh (about 3 provider requests)" }));
    expect(props.onRefresh).toHaveBeenCalledTimes(1);
  });

  it("refreshes \"Updated ...\" every minute and stops the timer on unmount", () => {
    jest.useFakeTimers({ now: new Date("2026-10-08T10:00:00.000Z") });
    try {
      const { unmount } = render(
        <ActionBar
          total={12}
          sort="found"
          onSortChange={jest.fn()}
          age="default"
          onAgeChange={jest.fn()}
          onRefresh={jest.fn()}
          updatedAt="2026-10-08T09:59:30.000Z"
        />
      );
      expect(screen.getByText("Updated just now")).toBeInTheDocument();

      act(() => {
        jest.advanceTimersByTime(UPDATED_AGO_TICK_MS);
      });
      expect(screen.getByText("Updated 1 minute ago")).toBeInTheDocument();
      act(() => {
        jest.advanceTimersByTime(UPDATED_AGO_TICK_MS);
      });
      expect(screen.getByText("Updated 2 minutes ago")).toBeInTheDocument();

      expect(jest.getTimerCount()).toBe(1);
      unmount();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it("words the refresh hint for 0, 1 and an unknown count", () => {
    expect(getRefreshLabel(0)).toBe("Refresh (no provider requests)");
    expect(getRefreshLabel(1)).toBe("Refresh (about 1 provider request)");
    expect(getRefreshLabel(null)).toBe("Refresh");
  });

  it("omits the update time without a completed run and disables Refresh while searching", () => {
    renderBar({ updatedAt: null, providerRequests: 0, refreshing: true });
    expect(screen.queryByText(/^Updated /)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh (no provider requests)" })).toBeDisabled();
  });

  it("offers the v2 sorts and the posting age", () => {
    const props = renderBar();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Sort by" }));
    const options = within(screen.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent);
    expect(options).toEqual(["Newest found", "Newest posted", "Best match", "Relevance of latest search"]);
    fireEvent.click(screen.getByRole("option", { name: "Best match" }));
    expect(props.onSortChange).toHaveBeenCalledWith("match");

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Posting age" }));
    fireEvent.click(screen.getByRole("option", { name: "Hide possibly closed" }));
    expect(props.onAgeChange).toHaveBeenCalledWith("fresh");
  });
});

describe("StatusViewTabs", () => {
  const counts: FeedCounts = { new: 4, saved: 2, applied: 1, hidden: 3 };

  it("labels each status view with its count and selects the current one", () => {
    const onChange = jest.fn();
    render(<StatusViewTabs view="saved" counts={counts} onChange={onChange} />);
    expect(screen.getByRole("tab", { name: "All (4 new)" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tab", { name: "Saved (2)" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Applied (1)" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Hidden (3)" }));
    expect(onChange).toHaveBeenCalledWith("hidden");
  });

  it("shows plain labels while the counts are unknown", () => {
    render(<StatusViewTabs view="all" onChange={jest.fn()} />);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["All", "Saved", "Applied", "Hidden"]);
  });

  it("gives each tab the id that labels the list it controls", () => {
    render(<StatusViewTabs view="saved" onChange={jest.fn()} controlsId="job-list" />);
    for (const view of ["all", "saved", "applied", "hidden"] as const) {
      const tab = screen.getByRole("tab", { name: new RegExp(`^${view}`, "i") });
      expect(tab).toHaveAttribute("id", statusViewTabId(view));
      expect(tab).toHaveAttribute("aria-controls", "job-list");
    }
  });
});

describe("RunProgressBanner", () => {
  it("renders only an empty status region without a run", () => {
    render(<RunProgressBanner searchRun={null} matchRun={null} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps one status region mounted and changes only its text", () => {
    const { rerender } = render(<RunProgressBanner searchRun={null} matchRun={null} />);
    const status = screen.getByRole("status");

    rerender(
      <RunProgressBanner searchRun={makeSearchRun({ status: "running", finishedAt: null })} matchRun={makeMatchRun()} />
    );
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("Searching 2 searches...");
    expect(status).toHaveTextContent("Scoring 1 of 4");

    rerender(<RunProgressBanner searchRun={null} matchRun={makeMatchRun({ scored: 3 })} />);
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("Scoring 3 of 4");
    expect(status).not.toHaveTextContent("Searching");

    rerender(
      <RunProgressBanner searchRun={null} matchRun={makeMatchRun({ status: "completed", scored: 4 })} />
    );
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toBeEmptyDOMElement();
    expect(screen.getByRole("alert")).toHaveTextContent("Scored 4 jobs.");
  });

  it("shows an active search and an active match with determinate progress", () => {
    render(
      <RunProgressBanner
        searchRun={makeSearchRun({ status: "running", finishedAt: null })}
        matchRun={makeMatchRun({ free: true, scored: 1, skipped: [{ postingId: "p2", reason: "EXTRACTION_FAILED" }] })}
      />
    );
    expect(screen.getByText("Searching 2 searches...")).toBeInTheDocument();
    expect(screen.getByText("Scoring 2 of 4 (free)")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Scoring progress" })).toHaveAttribute("aria-valuenow", "50");
    expect(screen.queryByText(FREE_MATCH_SEARCH_NOTE)).not.toBeInTheDocument();
  });

  it("says that the free match will score the top results while such a search runs", () => {
    render(
      <RunProgressBanner
        searchRun={makeSearchRun({
          status: "running",
          finishedAt: null,
          freeMatch: { status: "requested", matchRunId: null, postingIds: [], reason: null },
        })}
        matchRun={null}
      />
    );
    expect(screen.getByText("Searching 2 searches...")).toBeInTheDocument();
    expect(screen.getByText("Your free match will score the top results.")).toBeInTheDocument();
  });

  it("does not show progress for a search that already ended", () => {
    render(<RunProgressBanner searchRun={makeSearchRun()} matchRun={null} />);
    expect(screen.queryByText(/^Searching/)).not.toBeInTheDocument();
  });

  it("summarizes finished search runs, including the free match outcome", () => {
    const onDismiss = jest.fn();
    const { rerender } = render(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          freeMatch: { status: "no_results", matchRunId: null, postingIds: [], reason: null },
        })}
        onDismissSearchSummary={onDismiss}
        matchRun={null}
      />
    );
    expect(
      screen.getByText("Found 12 jobs, 5 new. There were no jobs to score, so your free match is still available.")
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    rerender(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          status: "partial",
          failures: [{ provider: "jsearch", query: "React", reason: "timeout" }],
        })}
        matchRun={null}
      />
    );
    expect(screen.getByText(/took too long to respond.*Found 12 jobs, 5 new\./)).toBeInTheDocument();

    rerender(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({ status: "failed", error: "INTERRUPTED", postingsFound: 0 })}
        matchRun={null}
      />
    );
    expect(screen.getByText("The search stopped before it finished. Please try again.")).toBeInTheDocument();
  });

  it.each<[string, SearchRun["error"], string]>([
    ["every provider request failed (error null)", null, "No job source responded, so no jobs were found. Please try again later."],
    ["an unexpected error (INTERNAL)", "INTERNAL", "Something went wrong on our side while searching. Please try again."],
    ["the run stopped (INTERRUPTED)", "INTERRUPTED", "The search stopped before it finished. Please try again."],
  ])("explains a failed search run when %s, and that the free match is still available", (_label, error, message) => {
    render(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          status: "failed",
          error,
          postingsFound: 0,
          newPostings: 0,
          failures: error === null ? [{ provider: "jsearch", query: "React", reason: "unavailable" }] : [],
          freeMatch: { status: "no_results", matchRunId: null, postingIds: [], reason: null },
        })}
        matchRun={null}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(`${message} Your free match is still available.`);
  });

  it("summarizes finished match runs with skipped jobs and the cost", () => {
    const { rerender } = render(
      <RunProgressBanner
        searchRun={null}
        matchRun={makeMatchRun({
          status: "completed",
          scored: 3,
          skipped: [{ postingId: "p4", reason: "EXTRACTION_FAILED" }],
          charge: { free: false, costCents: 4.2, promptTokens: 900, completionTokens: 120, jobsMatched: 3, cachedJobs: 1 },
        })}
      />
    );
    expect(screen.getByText("Scored 3 jobs. 1 could not be analyzed. Charged $0.042.")).toBeInTheDocument();

    rerender(
      <RunProgressBanner
        searchRun={null}
        matchRun={makeMatchRun({
          status: "completed",
          free: true,
          scored: 4,
          charge: { free: true, costCents: 0, promptTokens: 0, completionTokens: 0, jobsMatched: 4, cachedJobs: 4 },
        })}
      />
    );
    expect(screen.getByText("Scored 4 jobs. This was your free match.")).toBeInTheDocument();

    rerender(
      <RunProgressBanner searchRun={null} matchRun={makeMatchRun({ status: "failed", error: "INTERRUPTED", scored: 2 })} />
    );
    expect(screen.getByText("Scoring stopped before it finished. 2 jobs scored.")).toBeInTheDocument();
  });

  it("does not say \"No charge\" for a paid run whose charge is not recorded yet", () => {
    const paid = (promptTokens: number, completionTokens: number) =>
      makeMatchRun({
        status: "completed",
        scored: 2,
        charge: { free: false, costCents: 0, promptTokens, completionTokens, jobsMatched: 2, cachedJobs: 0 },
      });
    const { rerender } = render(<RunProgressBanner searchRun={null} matchRun={paid(900, 120)} />);
    expect(
      screen.getByText(
        "Scored 2 jobs. The charge is still being processed and will show in your billing history."
      )
    ).toBeInTheDocument();

    rerender(<RunProgressBanner searchRun={null} matchRun={paid(0, 0)} />);
    expect(screen.getByText("Scored 2 jobs. No charge.")).toBeInTheDocument();
  });

  it("explains why a free match did not start", () => {
    expect(getFreeMatchNotice("FREE_MATCH_UNAVAILABLE")).toBe(
      "Your free match is no longer available. Review the cost before scoring."
    );
    // No reason: an unexpected failure, so the free match may still be available.
    expect(getFreeMatchNotice(null)).toBe("Your free match could not start. Review the jobs before scoring.");
    expect(getFreeMatchNotice("MATCH_IN_PROGRESS")).toMatch(/another scoring run/);
  });
});

describe("FirstTimeCTA", () => {
  const status: SearchStatus = {
    freeMatchAvailable: true,
    freeMatchUsed: false,
    profileSectionsFilled: 4,
    profileSectionsRequired: 3,
    freeMatchJobLimit: 25,
    paidMatchJobLimit: 50,
    savedSearchesCount: 0,
    hasPreviousSearch: false,
    lastCompletedRun: null,
    providers: ["fixture"],
  };

  const renderCta = (overrides: Partial<React.ComponentProps<typeof FirstTimeCTA>> = {}) => {
    const props: React.ComponentProps<typeof FirstTimeCTA> = {
      status,
      queries: ["Frontend engineer", "React developer"],
      isAi: (query) => query === "React developer",
      building: false,
      onRetryBuild: jest.fn(),
      onStart: jest.fn(),
      running: false,
      onEditSearches: jest.fn(),
      ...overrides,
    };
    render(<FirstTimeCTA {...props} />);
    return props;
  };

  it("previews the draft queries with sparkles on AI ones and starts the search", () => {
    const props = renderCta();
    const list = screen.getByRole("list", { name: "Suggested searches" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getAllByTitle("AI suggestion")).toHaveLength(1);
    expect(screen.getByText("Free, one time")).toBeInTheDocument();
    expect(
      screen.getByText("Your free match will score the top results (up to 25 jobs). Later matches are billed per use.")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Find my jobs" }));
    expect(props.onStart).toHaveBeenCalledTimes(1);
  });

  it("shows the running state and blocks a second start", () => {
    renderCta({ running: true });
    expect(screen.getByRole("button", { name: "Finding jobs..." })).toBeDisabled();
  });

  it("offers a retry when building failed and waits while the draft loads", () => {
    const props = renderCta({ queries: [], buildFailed: true });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(props.onRetryBuild).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Find my jobs" })).toBeDisabled();
  });
});

describe("SavedSearchesTab", () => {
  const saved: SavedJobSearch = {
    id: "s1",
    name: "Frontend roles",
    queries: ["React developer", "Vue"],
    filters: { remote: true },
    sort: "match",
    aiQueryKeys: ["react developer"],
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  };

  it("lists the queries with AI sparkles, the filters and the sort, and runs a search", () => {
    const onLoad = jest.fn();
    render(<SavedSearchesTab savedSearches={[saved]} isLoading={false} onLoad={onLoad} onDelete={jest.fn()} />);
    const queries = screen.getByRole("list", { name: "Searches in Frontend roles" });
    expect(within(queries).getAllByRole("listitem")).toHaveLength(2);
    expect(within(queries).getAllByTitle("AI suggestion")).toHaveLength(1);
    expect(screen.getByText("Filters: Remote only")).toBeInTheDocument();
    expect(screen.getByText("Sorted by Best match")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Run search" }));
    expect(onLoad).toHaveBeenCalledWith(saved);
  });

  it("disables Run search while disabled, but not Delete", () => {
    const onLoad = jest.fn();
    render(<SavedSearchesTab savedSearches={[saved]} isLoading={false} onLoad={onLoad} onDelete={jest.fn()} disabled />);
    expect(screen.getByRole("button", { name: "Run search" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete saved search Frontend roles" })).toBeEnabled();
  });

  it("deletes only after confirmation", async () => {
    const onDelete = jest.fn();
    render(<SavedSearchesTab savedSearches={[saved]} isLoading={false} onLoad={jest.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete saved search Frontend roles" }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(saved));
  });
});

describe("SavedSearchesMenu", () => {
  const saved: SavedJobSearch = {
    id: "s1",
    name: "Frontend roles",
    queries: ["React", "Vue"],
    filters: { remote: true },
    sort: null,
    aiQueryKeys: [],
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
      onManage: jest.fn(),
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

  it("loads a saved search from a menu item", () => {
    const props = renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Frontend roles/ }));
    expect(props.onLoad).toHaveBeenCalledWith(saved);
  });

  it("offers managing saved searches as its own menu item, with no controls nested in items", () => {
    const props = renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).queryByRole("button")).not.toBeInTheDocument();

    fireEvent.click(within(menu).getByRole("menuitem", { name: "Manage saved searches" }));
    expect(props.onManage).toHaveBeenCalledTimes(1);
    expect(props.onLoad).not.toHaveBeenCalled();
  });

  it("hides the manage item when there is nothing to manage", () => {
    renderMenu({ savedSearches: [] });
    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    expect(screen.getByRole("menuitem", { name: "No saved searches yet" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("menuitem", { name: "Manage saved searches" })).not.toBeInTheDocument();
  });
});
