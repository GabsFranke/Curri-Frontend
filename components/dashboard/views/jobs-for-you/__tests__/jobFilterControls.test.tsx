import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as jobsApi from "@/lib/api/jobs";
import type { FeedFacets, FeedResponse, FeedView, JobSearchFilters } from "@/types/jobs.types";
import JobFilterBar from "../components/JobFilterBar";
import JobFiltersDialog, { RESULT_COUNT_DEBOUNCE_MS } from "../components/JobFiltersDialog";
import SaveSearchButton from "../components/SaveSearchButton";
import SortMenuButton from "../components/SortMenuButton";

jest.mock("@/lib/api/jobs");

// The filters dialog mounts many MUI controls in jsdom; a full parallel run is
// much slower than this file alone.
jest.setTimeout(30_000);

/** The debounced count can take a while to show during a full parallel run. */
const SLOW = { timeout: 5000 };

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

const feedWithTotal = (total: number): FeedResponse => ({
  items: [],
  total,
  page: 1,
  limit: 1,
  hasMore: total > 1,
  counts: { new: 0, saved: 0, applied: 0, hidden: 0 },
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const FACETS: FeedFacets = {
  total: 40,
  workplace: { remote: 25, onsite: 15 },
  employmentTypes: { FULLTIME: 30, PARTTIME: 4, CONTRACTOR: 5, INTERN: 1 },
  seniorities: { intern: 1, entry: 6, mid: 20, senior: 9, lead: 3, director: 1 },
  withSalary: 12,
  matchTiers: { strong: 5, moderate: 8, weak: 2, unscored: 25 },
  companies: [
    { value: "Acme, Inc.", count: 7 },
    { value: "Globex", count: 3 },
  ],
  locations: [
    { value: "Berlin, Germany", count: 9 },
    { value: "Buenos Aires, Argentina", count: 4 },
  ],
  countries: [
    { value: "AR", count: 6 },
    { value: "BR", count: 2 },
  ],
  worldwide: 14,
  reachUnknown: 3,
};

beforeEach(() => {
  jest.clearAllMocks();
  api.getFeed.mockResolvedValue(feedWithTotal(42));
});

describe("SortMenuButton", () => {
  it("shows the current sort and offers the four sorts as a menu", () => {
    const onChange = jest.fn();
    render(<SortMenuButton sort="found" onChange={onChange} />);

    const button = screen.getByRole("button", { name: "Sort: Recently found" });
    expect(button).toHaveAttribute("aria-haspopup", "menu");
    fireEvent.click(button);

    const items = within(screen.getByRole("menu")).getAllByRole("menuitemradio");
    expect(items.map((item) => item.textContent)).toEqual([
      "Recently found",
      "Recently posted",
      "Best match",
      "Search relevance",
    ]);
    expect(items[0]).toHaveAttribute("aria-checked", "true");
    expect(items[2]).toHaveAttribute("aria-checked", "false");

    fireEvent.click(items[2]);
    expect(onChange).toHaveBeenCalledWith("match");
  });

  it("does not report choosing the current sort again", () => {
    const onChange = jest.fn();
    render(<SortMenuButton sort="posted" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Sort: Recently posted" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently posted" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("JobFilterBar", () => {
  const renderBar = (filters: JobSearchFilters, view: FeedView = "all") => {
    const props = {
      filters,
      view,
      onFiltersChange: jest.fn(),
      onOpenFilters: jest.fn(),
      sort: "match" as const,
      onSortChange: jest.fn(),
    };
    const { rerender } = render(<JobFilterBar {...props} />);
    return { ...props, rerender: (next: JobSearchFilters) => rerender(<JobFilterBar {...props} filters={next} />) };
  };

  it("shows only Filters and the sort without active filters", () => {
    const props = renderBar({});
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    expect(props.onOpenFilters).toHaveBeenCalledWith();
    expect(screen.queryByRole("list", { name: "Active filters" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear all" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sort: Best match" })).toBeInTheDocument();
  });

  it("lists every active value as a chip and counts them on the Filters button", () => {
    renderBar({ remote: true, titleExcludes: ["Senior", "Lead"], datePosted: "week", sources: ["fixture"] });
    expect(screen.getByRole("button", { name: "Filters, 4 active" })).toBeInTheDocument();
    const chips = within(screen.getByRole("list", { name: "Active filters" }));
    expect(chips.getAllByRole("button", { name: /^Remove / }).map((button) => button.getAttribute("aria-label"))).toEqual([
      "Remove Past week",
      "Remove Title not: Senior",
      "Remove Title not: Lead",
      "Remove Remote",
    ]);
    expect(screen.queryByText(/fixture/i)).not.toBeInTheDocument();
  });

  it("removes one value with its x and opens the dialog at the category from its label", () => {
    const props = renderBar({ remote: true, titleExcludes: ["Senior", "Lead"] });

    fireEvent.click(screen.getByRole("button", { name: "Remove Title not: Senior" }));
    expect(props.onFiltersChange).toHaveBeenLastCalledWith({ remote: true, titleExcludes: ["Lead"] });

    fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }));
    expect(props.onFiltersChange).toHaveBeenLastCalledWith({ titleExcludes: ["Senior", "Lead"] });

    fireEvent.click(screen.getByRole("button", { name: "Title not: Lead" }));
    expect(props.onOpenFilters).toHaveBeenLastCalledWith("jobTitle");
    fireEvent.click(screen.getByRole("button", { name: "Remote" }));
    expect(props.onOpenFilters).toHaveBeenLastCalledWith("workplace");
  });

  it("clears every filter", () => {
    const props = renderBar({ remote: true, salaryMin: 100000 });
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(props.onFiltersChange).toHaveBeenCalledWith({});
  });

  it("leaves out Hide viewed and Hide applied outside All, and Clear all keeps them for All", () => {
    const filters: JobSearchFilters = { hideViewed: true, hideApplied: true, hideStale: true, remote: true };
    const props = renderBar(filters, "saved");

    expect(screen.getByRole("button", { name: "Filters, 2 active" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Hide viewed" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }));
    expect(props.onFiltersChange).toHaveBeenLastCalledWith({ hideStale: true, hideViewed: true, hideApplied: true });
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(props.onFiltersChange).toHaveBeenLastCalledWith({ hideViewed: true, hideApplied: true });
  });

  it("shows no chip and no count for flags the view ignores", () => {
    renderBar({ hideViewed: true }, "applied");
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Active filters" })).not.toBeInTheDocument();
  });

  it("moves focus to the next chip after a removal, then to Filters when none is left", () => {
    const props = renderBar({ titleExcludes: ["Senior", "Lead"], remote: true });

    fireEvent.click(screen.getByRole("button", { name: "Remove Title not: Senior" }));
    props.rerender({ titleExcludes: ["Lead"], remote: true });
    expect(screen.getByRole("button", { name: "Remove Title not: Lead" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }));
    props.rerender({ titleExcludes: ["Lead"] });
    // The last chip went away: its previous neighbour.
    expect(screen.getByRole("button", { name: "Remove Title not: Lead" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    props.rerender({});
    expect(screen.getByRole("button", { name: "Filters" })).toHaveFocus();
  });

  it("changes the sort from the same row", () => {
    const props = renderBar({});
    fireEvent.click(screen.getByRole("button", { name: "Sort: Best match" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently posted" }));
    expect(props.onSortChange).toHaveBeenCalledWith("posted");
  });
});

describe("SaveSearchButton", () => {
  const renderButton = (overrides: Partial<React.ComponentProps<typeof SaveSearchButton>> = {}) => {
    const props: React.ComponentProps<typeof SaveSearchButton> = {
      queries: ["React developer", "TypeScript"],
      locations: ["AR", "BR"],
      filters: { remote: true, titleExcludes: ["Senior"], sources: ["jsearch"] },
      sort: "match",
      defaultName: "React developer",
      onSave: jest.fn(() => Promise.resolve()),
      ...overrides,
    };
    render(<SaveSearchButton {...props} />);
    return props;
  };

  it("is disabled without a search to save", () => {
    renderButton({ queries: [] });
    expect(screen.getByRole("button", { name: "Save search" })).toBeDisabled();
  });

  it("shows what is saved (searches, Location, filters and sort) and saves under a name", async () => {
    const props = renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Save search" }));

    const dialog = screen.getByRole("dialog", { name: "Save this search" });
    expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue("React developer");
    const searches = within(dialog).getByRole("list", { name: "Searches" });
    expect(within(searches).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "React developer",
      "TypeScript",
    ]);
    const location = within(dialog).getByRole("list", { name: "Location" });
    expect(within(location).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Argentina",
      "Brazil",
    ]);
    const filters = within(dialog).getByRole("list", { name: "Filters" });
    expect(within(filters).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Title not: Senior",
      "Remote",
    ]);
    expect(within(dialog).getByText("Sorted by Best match")).toBeInTheDocument();
    expect(dialog).not.toHaveTextContent(/jsearch/i);

    fireEvent.change(within(dialog).getByRole("textbox", { name: "Name" }), { target: { value: "  Remote React  " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(props.onSave).toHaveBeenCalledWith("Remote React"), SLOW);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), SLOW);
  });

  it("says No location and No filters when none are set", () => {
    renderButton({ filters: {}, locations: [] });
    fireEvent.click(screen.getByRole("button", { name: "Save search" }));
    expect(screen.getByText("No location")).toBeInTheDocument();
    expect(screen.getByText("No filters")).toBeInTheDocument();
    expect(screen.getByText("Sorted by Best match")).toBeInTheDocument();
  });

  it("shows the limit error and keeps the dialog open", async () => {
    renderButton({
      onSave: jest.fn().mockRejectedValue(apiError(409, { code: "SAVED_SEARCHES_LIMIT", message: "limit" })),
    });
    fireEvent.click(screen.getByRole("button", { name: "Save search" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("You can keep up to 20 saved searches. Delete one first.", {}, SLOW)).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Save this search" })).toBeInTheDocument();
  });
});

describe("JobFiltersDialog", () => {
  const renderDialog = (overrides: Partial<React.ComponentProps<typeof JobFiltersDialog>> = {}) => {
    const props: React.ComponentProps<typeof JobFiltersDialog> = {
      open: true,
      filters: {},
      view: "all",
      facets: FACETS,
      onApply: jest.fn(),
      onClose: jest.fn(),
      ...overrides,
    };
    const view = render(<JobFiltersDialog {...props} />);
    return { props, ...view };
  };

  const nav = () => within(screen.getByRole("navigation", { name: "Filter categories" }));
  const footer = () => within(screen.getByRole("list", { name: "Your selected filters" }));
  const showResults = () => screen.getByRole("button", { name: /^Show / });

  it("is a labelled dialog with a grouped nav of buttons, Selected filters first and current", () => {
    renderDialog();
    expect(screen.getByRole("dialog", { name: "Filters" })).toBeInTheDocument();

    const selected = nav().getByRole("button", { name: "Selected filters" });
    expect(selected).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("heading", { name: "Selected filters" })).toBeInTheDocument();
    expect(screen.getByText("No filters selected yet. Pick a category to add some.")).toBeInTheDocument();

    for (const [group, labels] of [
      ["Results", ["Date posted", "Exclude jobs", "Match score"]],
      ["Role", ["Job title", "Keywords and skills", "Experience", "Job type"]],
      ["Location", ["Workplace", "Location"]],
      ["Pay", ["Salary"]],
      ["Company", ["Company"]],
    ] as const) {
      const list = nav().getByRole("list", { name: group });
      expect(within(list).getAllByRole("button").map((button) => button.textContent)).toEqual(labels);
    }

    fireEvent.click(nav().getByRole("button", { name: "Salary" }));
    expect(nav().getByRole("button", { name: "Salary" })).toHaveAttribute("aria-current", "true");
    expect(selected).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("heading", { name: "Salary" })).toBeInTheDocument();
  });

  it("badges each category with its number of values and Selected filters with the active categories", () => {
    renderDialog({ filters: { titleExcludes: ["Senior", "Lead"], remote: true, sources: ["fixture"] } });
    expect(nav().getByRole("button", { name: "Selected filters, 2 active" })).toBeInTheDocument();
    expect(nav().getByRole("button", { name: "Job title, 2 active" })).toBeInTheDocument();
    expect(nav().getByRole("button", { name: "Workplace, 1 active" })).toBeInTheDocument();
    expect(nav().getByRole("button", { name: "Salary" })).toBeInTheDocument();
  });

  it("narrows the nav with the search and opens the first match on Enter", () => {
    renderDialog();
    const search = screen.getByRole("textbox", { name: "Search filters" });

    fireEvent.change(search, { target: { value: "sal" } });
    expect(nav().getAllByRole("button").map((button) => button.textContent)).toEqual(["Selected filters", "Salary"]);
    expect(nav().queryByRole("list", { name: "Role" })).not.toBeInTheDocument();

    fireEvent.keyDown(search, { key: "Enter" });
    expect(screen.getByRole("heading", { name: "Salary" })).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "zzz" } });
    expect(nav().getByText('No filters match "zzz".')).toBeInTheDocument();
  });

  it("opens at the category of a clicked chip", () => {
    renderDialog({ filters: { remote: true }, initialCategory: "workplace" });
    expect(screen.getByRole("heading", { name: "Workplace" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /^Remote/ })).toBeChecked();
  });

  it("stages changes and applies them only with Show results", () => {
    const { props } = renderDialog({ filters: { salaryMin: 100000 } });

    fireEvent.click(nav().getByRole("button", { name: "Workplace" }));
    fireEvent.click(screen.getByRole("radio", { name: "Remote, 25 jobs" }));
    fireEvent.click(nav().getByRole("button", { name: "Job type" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Contract, 5 jobs" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Full-time, 30 jobs" }));
    fireEvent.click(nav().getByRole("button", { name: "Date posted" }));
    fireEvent.click(screen.getByRole("radio", { name: "Past week" }));

    expect(footer().getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Remove Past week",
      "Remove Full-time",
      "Remove Contract",
      "Remove Remote",
      "Remove $100K+ USD",
    ]);
    expect(props.onApply).not.toHaveBeenCalled();

    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({
      remote: true,
      employmentTypes: ["FULLTIME", "CONTRACTOR"],
      salaryMin: 100000,
      datePosted: "week",
    });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("discards staged changes when closed, and stages a fresh copy when opened again", async () => {
    const { props, rerender } = renderDialog({ filters: { remote: true } });

    fireEvent.click(nav().getByRole("button", { name: "Salary" }));
    fireEvent.click(screen.getByRole("radio", { name: "$150K+" }));
    expect(footer().getByRole("button", { name: "Remove $150K+ USD" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close filters" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onApply).not.toHaveBeenCalled();

    rerender(<JobFiltersDialog {...props} open={false} />);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), SLOW);
    rerender(<JobFiltersDialog {...props} open />);
    expect(footer().getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Remove Remote",
    ]);
  });

  it("clears one category from the overview, removes single values, and clears everything", () => {
    const { props } = renderDialog({
      filters: { titleExcludes: ["Senior", "Lead"], remote: true, seniorities: ["entry", "mid"] },
    });

    const titles = screen.getByRole("region", { name: "Selected filters" });
    expect(within(titles).getByRole("region", { name: "Job title" })).toBeInTheDocument();
    fireEvent.click(within(titles).getByRole("button", { name: "Clear Job title" }));
    expect(within(titles).queryByRole("region", { name: "Job title" })).not.toBeInTheDocument();

    const experience = within(titles).getByRole("region", { name: "Experience" });
    fireEvent.click(within(experience).getByRole("button", { name: "Remove Entry level" }));
    expect(footer().getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Remove Mid level",
      "Remove Remote",
    ]);

    // The overview's category label jumps to that category.
    fireEvent.click(within(titles).getByRole("button", { name: "Workplace" }));
    expect(screen.getByRole("heading", { name: "Workplace" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear Workplace" }));
    expect(screen.getByRole("radio", { name: "Any, 40 jobs" })).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.queryByRole("list", { name: "Your selected filters" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear all" })).toBeDisabled();

    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({});
  });

  it("shows the live count of the staged filters, debounced", async () => {
    renderDialog({ view: "saved", filters: { remote: true } });
    expect(showResults()).toHaveTextContent("Show results");

    expect(await screen.findByRole("button", { name: "Show 42 results" }, SLOW)).toBeInTheDocument();
    expect(api.getFeed).toHaveBeenCalledTimes(1);
    expect(api.getFeed).toHaveBeenCalledWith({ view: "saved", remote: "true", limit: 1 });
    expect(screen.getByRole("status")).toHaveTextContent("42 matching jobs");

    api.getFeed.mockResolvedValue(feedWithTotal(1));
    fireEvent.click(nav().getByRole("button", { name: "Job title" }));
    const input = screen.getByRole("combobox", { name: "Title excludes" });
    fireEvent.change(input, { target: { value: "Senior" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(showResults()).toHaveTextContent("Show results");
    expect(await screen.findByRole("button", { name: "Show 1 result" }, SLOW)).toBeInTheDocument();
    expect(api.getFeed).toHaveBeenLastCalledWith({ view: "saved", remote: "true", titleExcludes: ["Senior"], limit: 1 });
  });

  it("asks for the count once per pause and ignores answers to older requests", async () => {
    jest.useFakeTimers();
    try {
      const older = deferred<FeedResponse>();
      const newer = deferred<FeedResponse>();
      api.getFeed.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
      renderDialog();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(RESULT_COUNT_DEBOUNCE_MS);
      });
      expect(api.getFeed).toHaveBeenCalledTimes(1);

      // Three quick changes make one request after the pause.
      fireEvent.click(nav().getByRole("button", { name: "Exclude jobs" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Hide jobs that may be closed" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Hide jobs I've viewed" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Hide jobs I've applied to" }));
      await act(async () => {
        await jest.advanceTimersByTimeAsync(RESULT_COUNT_DEBOUNCE_MS - 1);
      });
      expect(api.getFeed).toHaveBeenCalledTimes(1);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1);
      });
      expect(api.getFeed).toHaveBeenCalledTimes(2);
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "all",
        hideStale: "true",
        hideViewed: "true",
        hideApplied: "true",
        limit: 1,
      });

      await act(async () => newer.resolve(feedWithTotal(7)));
      expect(showResults()).toHaveTextContent("Show 7 results");
      await act(async () => older.resolve(feedWithTotal(99)));
      expect(showResults()).toHaveTextContent("Show 7 results");
    } finally {
      jest.useRealTimers();
    }
  });

  it("adds title terms with Enter or a comma and removes the last one with Backspace", () => {
    const { props } = renderDialog({ initialCategory: "jobTitle" });
    expect(screen.getByText(/"Java" does not match\s+"JavaScript"/)).toBeInTheDocument();
    const input = screen.getByRole("combobox", { name: "Title excludes" });

    fireEvent.change(input, { target: { value: "Senior" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.change(input, { target: { value: "Lead," } });
    fireEvent.change(input, { target: { value: "senior, Staff ,Principal" } });
    expect(input).toHaveValue("Principal");
    expect(screen.getByTitle("Remove Staff")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "" } });
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(screen.queryByTitle("Remove Staff")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTitle("Remove Lead"));

    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({ titleExcludes: ["Senior"] });
  });

  it("rejects terms over 60 characters and more than 20 terms", () => {
    const twenty = Array.from({ length: 20 }, (_, index) => `t${index}`);
    renderDialog({ initialCategory: "keywords", filters: { keywordExcludes: twenty } });
    const tooLong = "x".repeat(61);
    const mentions = screen.getByRole("combobox", { name: "Mentions any of" });

    fireEvent.change(mentions, { target: { value: tooLong } });
    fireEvent.keyDown(mentions, { key: "Enter" });
    expect(screen.getByText("Use at most 60 characters per term.")).toBeInTheDocument();
    expect(mentions).toHaveValue(tooLong);

    const excludes = screen.getByRole("combobox", { name: "Doesn't mention" });
    fireEvent.change(excludes, { target: { value: "one more" } });
    fireEvent.keyDown(excludes, { key: "Enter" });
    expect(screen.getByText("You can add up to 20 terms here.")).toBeInTheDocument();
    expect(screen.queryByTitle("Remove one more")).not.toBeInTheDocument();
  });

  it("suggests facet locations and companies, keeps commas inside them, and allows free text", async () => {
    const { props } = renderDialog({ initialCategory: "location" });
    const location = screen.getByRole("combobox", { name: "City or area" });

    fireEvent.change(location, { target: { value: "ber" } });
    const option = await screen.findByRole("option", { name: /Berlin, Germany/ }, SLOW);
    expect(option).toHaveTextContent("9");
    fireEvent.click(option);
    fireEvent.change(location, { target: { value: "Lisbon, Portugal" } });
    fireEvent.keyDown(location, { key: "Enter" });

    fireEvent.click(nav().getByRole("button", { name: "Company" }));
    const hide = screen.getByRole("combobox", { name: "Hide these companies" });
    fireEvent.change(hide, { target: { value: "acme" } });
    fireEvent.click(await screen.findByRole("option", { name: /Acme, Inc\./ }, SLOW));

    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({
      locations: ["Berlin, Germany", "Lisbon, Portugal"],
      excludeCompanies: ["Acme, Inc."],
    });
  });

  it("filters by the countries a job is open to, with facet counts first, and can leave out worldwide jobs", async () => {
    const { props } = renderDialog({ initialCategory: "location" });
    const region = screen.getByRole("region", { name: "Location" });
    const fields = within(region).getAllByRole("combobox").map((field) => field.getAttribute("id"));
    const open = screen.getByRole("combobox", { name: "Open to candidates in" });
    const city = screen.getByRole("combobox", { name: "City or area" });
    // "Open to candidates in" and the worldwide box sit above the existing City or area terms.
    expect(fields).toEqual([open.getAttribute("id"), city.getAttribute("id")]);
    expect(
      screen.getByText(
        "Remote jobs open to candidates in these countries, and on-site jobs located there. " +
          "3 remote jobs don't say who can apply and are left out once you choose a country."
      )
    ).toBeInTheDocument();

    act(() => open.focus());
    fireEvent.mouseDown(open);
    const offered = await screen.findAllByRole("option", {}, SLOW);
    expect(offered.slice(0, 3).map((option) => option.textContent)).toEqual(["Argentina6", "Brazil2", "Afghanistan"]);
    fireEvent.click(screen.getByRole("option", { name: /^Argentina/ }));
    fireEvent.change(open, { target: { value: "germ" } });
    fireEvent.click(await screen.findByRole("option", { name: "Germany" }, SLOW));

    const worldwide = screen.getByRole("checkbox", { name: "Include jobs open worldwide, 14 jobs" });
    expect(worldwide).toBeChecked();
    fireEvent.click(worldwide);
    expect(worldwide).not.toBeChecked();

    expect(footer().getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Open to: Argentina",
      "Open to: Germany",
      "No worldwide jobs",
    ]);
    await waitFor(
      () =>
        expect(api.getFeed).toHaveBeenLastCalledWith({
          view: "all",
          eligibleCountries: "AR,DE",
          excludeWorldwide: "true",
          limit: 1,
        }),
      SLOW
    );

    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({ eligibleCountries: ["AR", "DE"], excludeWorldwide: true });
  });

  it("removes an open country with its x and checks Include worldwide again when its chip goes", () => {
    const { props } = renderDialog({
      initialCategory: "location",
      filters: { eligibleCountries: ["AR", "BR"], excludeWorldwide: true },
    });
    expect(screen.getByRole("checkbox", { name: "Include jobs open worldwide, 14 jobs" })).not.toBeChecked();

    fireEvent.click(screen.getByTitle("Remove Brazil"));
    fireEvent.click(footer().getByRole("button", { name: "Remove No worldwide jobs" }));
    expect(screen.getByRole("checkbox", { name: "Include jobs open worldwide, 14 jobs" })).toBeChecked();
    expect(nav().getByRole("button", { name: "Location, 1 active" })).toBeInTheDocument();

    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({ eligibleCountries: ["AR"] });
  });

  it("finds the Location category when searching for worldwide or country", () => {
    renderDialog();
    fireEvent.change(screen.getByRole("textbox", { name: "Search filters" }), { target: { value: "worldwide" } });
    expect(nav().getAllByRole("button").map((button) => button.textContent)).toEqual(["Selected filters", "Location"]);
  });

  it("shows facet counts, tier ranges and captions for every structured category", () => {
    const { props } = renderDialog({ view: "hidden", initialCategory: "matchScore" });
    expect(screen.getByRole("checkbox", { name: "Strong match (80+), 5 jobs" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Moderate match (60-79), 8 jobs" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Weak match (under 60), 2 jobs" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Not scored, 25 jobs" }));

    fireEvent.click(nav().getByRole("button", { name: "Experience" }));
    expect(screen.getByText("Based on the job title.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Lead / Staff / Principal, 3 jobs" }));
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Years of experience required" }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((item) => item.textContent)).toEqual([
      "Any",
      "No experience required",
      "Up to 1 year",
      "Up to 2 years",
      "Up to 3 years",
      "Up to 4 years",
      "Up to 5 years",
      "Up to 7 years",
      "Up to 10 years",
    ]);
    fireEvent.click(screen.getByRole("option", { name: "Up to 2 years" }));

    fireEvent.click(nav().getByRole("button", { name: "Salary" }));
    expect(screen.getByRole("heading", { name: "Minimum salary (yearly, USD)" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Minimum salary (yearly, USD)" })).toBeInTheDocument();
    expect(screen.getByText(/^Salaries in other currencies are converted with daily exchange rates\./)).toBeInTheDocument();
    const rates = screen.getByRole("link", { name: "Rates By Exchange Rate API" });
    expect(rates).toHaveAttribute("href", "https://www.exchangerate-api.com");
    expect(rates).toHaveAttribute("target", "_blank");
    expect(rates).toHaveAttribute("rel", "noopener");
    fireEvent.click(screen.getByRole("checkbox", { name: "Only jobs that list a salary, 12 jobs" }));

    fireEvent.click(nav().getByRole("button", { name: "Date posted" }));
    expect(screen.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent)).toEqual([
      "Past 24 hours",
      "Past 3 days",
      "Past week",
      "Past 2 weeks",
      "Past month",
      "Last 2 months (default)",
      "Any time",
    ]);
    expect(screen.getByRole("radio", { name: "Last 2 months (default)" })).toBeChecked();
    expect(screen.getByText(/show jobs of any age by default/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Any time" }));

    fireEvent.click(nav().getByRole("button", { name: "Exclude jobs" }));
    expect(screen.getByText("Hiding viewed and applied jobs applies to the All tab.")).toBeInTheDocument();

    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({
      seniorities: ["lead"],
      maxYearsExperience: 2,
      salaryRequired: true,
      datePosted: "any",
      matchTiers: ["unscored"],
    });
  });

  it.each<["Enter" | "blur", "location" | "company", string, "locations" | "companies", string, string]>([
    ["Enter", "location", "City or area", "locations", "Berlin, Germany", "Berlin"],
    ["blur", "location", "City or area", "locations", "Berlin, Germany", "Berlin"],
    ["Enter", "company", "Only these companies", "companies", "Globex", "Glob"],
    ["blur", "company", "Only these companies", "companies", "Globex", "Glob"],
  ])(
    "adds the typed text on %s and never removes a chosen %s that matches it",
    async (how, category, label, key, chosen, typed) => {
      const { props } = renderDialog({ initialCategory: category, filters: { [key]: [chosen] } });
      const input = screen.getByRole("combobox", { name: label });

      act(() => input.focus());
      fireEvent.change(input, { target: { value: typed } });
      // A chosen value is not offered (or highlighted) again.
      await waitFor(() => expect(screen.queryByRole("option", { name: new RegExp(`^${typed}`) })).toBeNull());
      if (how === "Enter") fireEvent.keyDown(input, { key: "Enter" });
      else act(() => input.blur());

      fireEvent.click(showResults());
      expect(props.onApply).toHaveBeenCalledWith({ [key]: [chosen, typed] });
    }
  );

  it("adds a typed title term when the field is left, before Show results", () => {
    const { props } = renderDialog({ initialCategory: "jobTitle" });
    const input = screen.getByRole("combobox", { name: "Title excludes" });

    act(() => input.focus());
    fireEvent.change(input, { target: { value: "Senior" } });
    act(() => input.blur());
    fireEvent.click(showResults());

    expect(props.onApply).toHaveBeenCalledWith({ titleExcludes: ["Senior"] });
  });

  it("keeps rejected comma-separated terms, the parts after them and the unfinished text in the input", () => {
    const nineteen = Array.from({ length: 19 }, (_, index) => `t${index}`);
    renderDialog({ initialCategory: "keywords", filters: { keywordExcludes: nineteen } });
    const input = screen.getByRole("combobox", { name: "Doesn't mention" });
    const tooLong = "x".repeat(61);

    fireEvent.change(input, { target: { value: `PHP, ${tooLong}, Ruby, Perl, Go` } });

    // PHP fills the 20th place; the long term, Ruby and Perl stay, with the unfinished "Go".
    expect(screen.getByTitle("Remove PHP")).toBeInTheDocument();
    expect(input).toHaveValue(`${tooLong}, Ruby, Perl, Go`);
    expect(screen.getByText("You can add up to 20 terms here.")).toBeInTheDocument();
  });

  it("moves focus to a neighbouring value, else the category heading, when values go away", () => {
    renderDialog({ filters: { seniorities: ["entry", "mid"], remote: true } });
    const overview = screen.getByRole("region", { name: "Selected filters" });

    fireEvent.click(within(overview).getByRole("button", { name: "Remove Entry level" }));
    expect(within(overview).getByRole("button", { name: "Remove Mid level" })).toHaveFocus();

    fireEvent.click(within(overview).getByRole("button", { name: "Clear Workplace" }));
    expect(screen.getByRole("heading", { name: "Selected filters" })).toHaveFocus();

    fireEvent.click(footer().getByRole("button", { name: "Remove Mid level" }));
    expect(screen.getByRole("heading", { name: "Selected filters" })).toHaveFocus();
  });

  it("asks for no count once it closes and drops a pending request", async () => {
    jest.useFakeTimers();
    try {
      const pending = deferred<FeedResponse>();
      api.getFeed.mockReturnValueOnce(pending.promise);
      const onExited = jest.fn();
      const { props, rerender } = renderDialog({ onExited });

      // Closed before the debounce ends: no request at all.
      rerender(<JobFiltersDialog {...props} onExited={onExited} open={false} />);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1000);
      });
      expect(api.getFeed).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(onExited).toHaveBeenCalledTimes(1);

      // Closed while a request is in flight: its answer is dropped.
      rerender(<JobFiltersDialog {...props} onExited={onExited} open />);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(RESULT_COUNT_DEBOUNCE_MS);
      });
      expect(api.getFeed).toHaveBeenCalledTimes(1);
      rerender(<JobFiltersDialog {...props} onExited={onExited} open={false} />);
      await act(async () => pending.resolve(feedWithTotal(5)));
      expect(screen.queryByRole("button", { name: "Show 5 results" })).not.toBeInTheDocument();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1000);
      });
      expect(api.getFeed).toHaveBeenCalledTimes(1);
      expect(onExited).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("is a centered dialog on a desktop viewport", () => {
    renderDialog();
    expect(screen.getByRole("dialog", { name: "Filters" })).not.toHaveClass("MuiDialog-paperFullScreen");
  });

  it("works without facets (no counts)", () => {
    renderDialog({ facets: undefined, initialCategory: "jobType" });
    expect(screen.getByRole("checkbox", { name: "Full-time" })).toBeInTheDocument();
  });

  /** Makes `useMediaQuery` match the queries that contain `feature` (jsdom has no matchMedia). */
  const mockMatchMedia = (feature: string) => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: query.includes(feature),
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
  };

  describe("on a short viewport (landscape phone)", () => {
    const originalMatchMedia = window.matchMedia;

    beforeEach(() => mockMatchMedia("max-height"));

    afterEach(() => {
      window.matchMedia = originalMatchMedia;
    });

    it("is full screen with the nav and the category side by side", () => {
      renderDialog({ initialCategory: "salary" });
      expect(screen.getByRole("dialog", { name: "Filters" })).toHaveClass("MuiDialog-paperFullScreen");
      expect(screen.getByRole("navigation", { name: "Filter categories" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Salary" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Back to filter categories" })).not.toBeInTheDocument();
    });
  });

  describe("below sm", () => {
    const originalMatchMedia = window.matchMedia;

    beforeEach(() => {
      window.matchMedia = jest.fn().mockImplementation((query: string) => ({
        matches: query.includes("max-width"),
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }));
    });

    afterEach(() => {
      window.matchMedia = originalMatchMedia;
    });

    it("is full screen with the nav and the category as two steps", () => {
      renderDialog({ filters: { remote: true } });
      expect(screen.getByRole("dialog", { name: "Filters" })).toHaveClass("MuiDialog-paperFullScreen");
      expect(screen.getByRole("navigation", { name: "Filter categories" })).toBeInTheDocument();
      expect(screen.queryByRole("region")).not.toBeInTheDocument();

      fireEvent.click(nav().getByRole("button", { name: "Workplace, 1 active" }));
      expect(screen.queryByRole("navigation", { name: "Filter categories" })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Workplace" })).toBeInTheDocument();
      // The footer stays on both steps.
      expect(showResults()).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Back to filter categories" }));
      expect(screen.getByRole("navigation", { name: "Filter categories" })).toBeInTheDocument();
    });

    it("moves focus to the category heading, and back to its nav button", () => {
      renderDialog({ filters: { remote: true } });

      fireEvent.click(nav().getByRole("button", { name: "Workplace, 1 active" }));
      expect(screen.getByRole("heading", { name: "Workplace" })).toHaveFocus();

      fireEvent.click(screen.getByRole("button", { name: "Back to filter categories" }));
      expect(nav().getByRole("button", { name: "Workplace, 1 active" })).toHaveFocus();
    });

    it("opens straight at a chip's category", () => {
      renderDialog({ filters: { remote: true }, initialCategory: "workplace" });
      expect(screen.getByRole("heading", { name: "Workplace" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Back to filter categories" })).toBeInTheDocument();
    });
  });
});
