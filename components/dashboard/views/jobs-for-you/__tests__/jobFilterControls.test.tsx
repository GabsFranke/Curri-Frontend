import React from "react";
import { act, fireEvent, render as rtlRender, screen, waitFor, within, type RenderOptions } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import * as jobsApi from "@/lib/api/jobs";
import type { FeedFacets, FeedResponse, FeedView, JobSearchFilters, SalaryOptions } from "@/types/jobs.types";
import JobFilterBar from "../components/JobFilterBar";
import JobFiltersPanel, { FILTER_APPLY_DEBOUNCE_MS, HIGHLIGHT_MS } from "../components/JobFiltersPanel";
import { formatAmountInput, parseSalaryAmount } from "../components/SalaryAmountInput";
import SaveSearchButton, { defaultSearchName } from "../components/SaveSearchButton";
import SortMenuButton from "../components/SortMenuButton";
import { JobsAccessContext, MEMBER_ACCESS, type JobsAccess } from "../context/JobsAccessContext";

jest.mock("@/lib/api/jobs");

// The filters panel mounts many MUI controls in jsdom; a full parallel run is
// much slower than this file alone.
jest.setTimeout(30_000);

/** Debounced changes and salary options can take a while to show during a full parallel run. */
const SLOW = { timeout: 5000 };

const appTheme = createAppTheme();
/** Renders in the app theme, around the test's own wrapper when it has one. */
const render = (ui: React.ReactElement, { wrapper: Inner, ...options }: RenderOptions = {}) =>
  rtlRender(ui, {
    ...options,
    wrapper: ({ children }) => (
      <ThemeProvider theme={appTheme}>{Inner ? <Inner>{children}</Inner> : children}</ThemeProvider>
    ),
  });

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

/** `salary-options` as the backend answers it: Argentina's default, suggestions per currency and period. */
const SUGGESTIONS: Record<string, number[]> = {
  "ARS:month": [270000, 470000, 680000, 1100000, 1600000],
  "ARS:year": [3300000, 5700000, 8100000, 13000000, 19000000],
  "EUR:year": [18000, 32000, 46000, 74000, 110000],
  "EUR:month": [1500, 2700, 3800, 6100, 9200],
  "USD:year": [20000, 35000, 50000, 80000, 120000],
  "USD:month": [1700, 2900, 4200, 6700, 10000],
};

const salaryOptions = async ({ currency, period = "year" }: { currency?: string; period?: "month" | "year" } = {}) => {
  const code = currency ?? "ARS";
  const options: SalaryOptions = {
    defaultCurrency: "ARS",
    currencies: ["USD", "ARS", "EUR", "PLN"],
    suggestions: SUGGESTIONS[`${code}:${period}`] ?? [],
  };
  return options;
};

/** Intl puts a no-break space between a currency code and its amount ("ARS 2M"). */
const plain = (text: string | null) => (text === null ? null : text.replace(/\u00a0/g, " "));

beforeEach(() => {
  jest.clearAllMocks();
  api.getFeed.mockResolvedValue(feedWithTotal(42));
  api.getSalaryOptions.mockImplementation(salaryOptions);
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
  const EIGHT = ["Senior", "Lead", "SAP", ".NET", "Analista", "Principal", "Forward", "Staff"];

  type FiltersUpdater = (current: JobSearchFilters) => JobSearchFilters;

  const renderBar = (filters: JobSearchFilters, view: FeedView = "all", filtersOpen = false) => {
    let shown = filters;
    const onFiltersChange = jest.fn<void, [FiltersUpdater]>();
    const props = {
      filters,
      view,
      onFiltersChange,
      onOpenFilters: jest.fn(),
      onToggleFilters: jest.fn(),
      filtersOpen,
      filtersPanelId: "filters-panel",
      sort: "match" as const,
      onSortChange: jest.fn(),
    };
    const { rerender } = render(<JobFilterBar {...props} />);
    return {
      ...props,
      rerender: (next: JobSearchFilters) => {
        shown = next;
        rerender(<JobFilterBar {...props} filters={next} />);
      },
      /** The last change, applied to the filters on screen. */
      lastResult: () => onFiltersChange.mock.calls[onFiltersChange.mock.calls.length - 1][0](shown),
      /** Every change in order, as the URL state applies them before it re-renders. */
      allResults: () => onFiltersChange.mock.calls.reduce((current, [update]) => update(current), shown),
    };
  };

  const removeLabels = () =>
    within(screen.getByRole("list", { name: "Active filters" }))
      .getAllByRole("button", { name: /^Remove / })
      .map((button) => button.getAttribute("aria-label"));

  it("shows only Filters and the sort without active filters, in one button style", () => {
    const props = renderBar({});
    const filters = screen.getByRole("button", { name: "Filters" });
    fireEvent.click(filters);
    expect(props.onToggleFilters).toHaveBeenCalledTimes(1);
    expect(props.onOpenFilters).not.toHaveBeenCalled();
    expect(screen.queryByRole("list", { name: "Active filters" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear all" })).not.toBeInTheDocument();
    const sort = screen.getByRole("button", { name: "Sort: Best match" });
    for (const button of [filters, sort]) {
      expect(button).toHaveClass("MuiButton-outlined", "MuiButton-colorInherit");
    }
  });

  it("shows one chip per field and counts every value on the Filters button", () => {
    renderBar({ remote: true, titleExcludes: ["Senior", "Lead"], datePosted: "week", sources: ["fixture"] });
    expect(screen.getByRole("button", { name: "Filters, 4 active" })).toBeInTheDocument();
    expect(removeLabels()).toEqual(["Remove Past week", "Remove Title not filters (2)", "Remove Remote"]);
    expect(screen.getByText("Title not: Senior, Lead")).toBeInTheDocument();
    expect(screen.queryByText(/fixture/i)).not.toBeInTheDocument();
  });

  it("labels several values of a field with the first two and how many more", () => {
    renderBar({
      titleExcludes: EIGHT,
      employmentTypes: ["FULLTIME", "PARTTIME", "CONTRACTOR"],
      eligibleCountries: ["AR", "BR"],
      seniorities: ["entry", "mid"],
    });
    const chips = within(screen.getByRole("list", { name: "Active filters" }));
    expect(chips.getByText("Title not: Senior, Lead +6")).toBeInTheDocument();
    expect(chips.getByText("Full-time, Part-time +1")).toBeInTheDocument();
    expect(chips.getByText("Entry level, Mid level")).toBeInTheDocument();
    expect(chips.getByText("Open to: Argentina, Brazil")).toBeInTheDocument();
    expect(removeLabels()).toEqual([
      "Remove Title not filters (8)",
      "Remove Seniority filters (2)",
      "Remove Job type filters (3)",
      "Remove Open to filters (2)",
    ]);
    const grouped = chips.getByRole("button", { name: "Title not: 8 values, show all" });
    expect(grouped).toHaveAttribute("aria-haspopup", "dialog");
    expect(grouped).toHaveAttribute("aria-expanded", "false");
  });

  it("removes every value of a field with the chip's x, and one value of a single chip", () => {
    const props = renderBar({ remote: true, titleExcludes: EIGHT, datePosted: "week" });

    fireEvent.click(screen.getByRole("button", { name: "Remove Title not filters (8)" }));
    expect(props.lastResult()).toEqual({ remote: true, datePosted: "week" });

    fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }));
    expect(props.lastResult()).toEqual({ titleExcludes: EIGHT, datePosted: "week" });
  });

  it("toggles the filters panel it controls, expanded while the panel is open", () => {
    renderBar({ remote: true });
    const closed = screen.getByRole("button", { name: "Filters, 1 active" });
    expect(closed).toHaveAttribute("aria-expanded", "false");
    // The closed panel is not mounted: nothing to point at.
    expect(closed).not.toHaveAttribute("aria-controls");
    expect(closed).not.toHaveAttribute("aria-haspopup");
  });

  it("shows the Filters button pressed while the panel is open", () => {
    const props = renderBar({}, "all", true);
    const open = screen.getByRole("button", { name: "Filters" });
    expect(open).toHaveAttribute("aria-expanded", "true");
    expect(open).toHaveAttribute("aria-controls", "filters-panel");
    fireEvent.click(open);
    expect(props.onToggleFilters).toHaveBeenCalledTimes(1);
  });

  it("opens the panel at the category from a single value's label", () => {
    const props = renderBar({ remote: true, titleExcludes: ["Lead"] });
    fireEvent.click(screen.getByRole("button", { name: "Title not: Lead" }));
    expect(props.onOpenFilters).toHaveBeenLastCalledWith("jobTitle");
    fireEvent.click(screen.getByRole("button", { name: "Remote" }));
    expect(props.onOpenFilters).toHaveBeenLastCalledWith("workplace");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lists every value of a grouped chip in a popover, each with its own x", () => {
    const props = renderBar({ titleExcludes: EIGHT, remote: true });
    const grouped = screen.getByRole("button", { name: "Title not: 8 values, show all" });
    fireEvent.click(grouped);

    expect(grouped).toHaveAttribute("aria-expanded", "true");
    expect(props.onOpenFilters).not.toHaveBeenCalled();
    const popover = screen.getByRole("dialog", { name: "Title not filters" });
    expect(within(popover).getAllByRole("listitem").map((item) => item.textContent)).toEqual(EIGHT);

    fireEvent.click(within(popover).getByRole("button", { name: "Remove Title not: SAP" }));
    expect(props.lastResult()).toEqual({ titleExcludes: EIGHT.filter((term) => term !== "SAP"), remote: true });
    // The value leaves the popover at once, and focus moves to the next one.
    expect(within(popover).getAllByRole("listitem")).toHaveLength(7);
    expect(within(popover).getByRole("button", { name: "Remove Title not: .NET" })).toHaveFocus();
    props.rerender({ titleExcludes: EIGHT.filter((term) => term !== "SAP"), remote: true });

    // The popover stays open with the other values.
    const updated = screen.getByRole("dialog", { name: "Title not filters" });
    expect(within(updated).getAllByRole("listitem")).toHaveLength(7);
    expect(within(updated).getByRole("button", { name: "Remove Title not: .NET" })).toHaveFocus();
    expect(screen.getByText("Title not: Senior, Lead +5")).toBeInTheDocument();
  });

  it("closes the popover by itself when its last value goes, and focus moves on", async () => {
    const props = renderBar({ titleExcludes: ["Senior", "Lead"], remote: true });
    fireEvent.click(screen.getByRole("button", { name: "Title not: 2 values, show all" }));

    fireEvent.click(screen.getByRole("button", { name: "Remove Title not: Senior" }));
    props.rerender({ titleExcludes: ["Lead"], remote: true });
    // One value left: still listed, and the toolbar chip is a single value again.
    const popover = screen.getByRole("dialog", { name: "Title not filters" });
    expect(within(popover).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Lead"]);

    fireEvent.click(within(popover).getByRole("button", { name: "Remove Title not: Lead" }));
    expect(props.lastResult()).toEqual({ remote: true });
    props.rerender({ remote: true });

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Remove Remote" })).toHaveFocus();
  });

  it("keeps both values out after two quick removals, before the filters come back", async () => {
    const props = renderBar({ titleExcludes: ["Senior", "Lead", "SAP"], remote: true });
    fireEvent.click(screen.getByRole("button", { name: "Title not: 3 values, show all" }));
    const popover = screen.getByRole("dialog", { name: "Title not filters" });

    // No re-render with new filters between the two clicks (the URL has not updated yet).
    fireEvent.click(within(popover).getByRole("button", { name: "Remove Title not: Senior" }));
    fireEvent.click(within(popover).getByRole("button", { name: "Remove Title not: SAP" }));

    expect(within(popover).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Lead"]);
    expect(props.allResults()).toEqual({ titleExcludes: ["Lead"], remote: true });

    // Then the last one, and the whole chip with it.
    fireEvent.click(within(popover).getByRole("button", { name: "Remove Title not: Lead" }));
    expect(props.allResults()).toEqual({ remote: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("removes a salary chip with its currency and period, from the latest filters", () => {
    const props = renderBar({ salaryMin: 2000000, salaryCurrency: "ARS", salaryPeriod: "month", titleExcludes: ["Lead"] });
    fireEvent.click(screen.getByRole("button", { name: /^Remove ARS/ }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Title not: Lead" }));
    expect(props.allResults()).toEqual({});
  });

  it("opens the panel at the chip's category from Edit in Filters, and Escape returns focus to the chip", async () => {
    const props = renderBar({ titleExcludes: ["Senior", "Lead"] });
    const grouped = screen.getByRole("button", { name: "Title not: 2 values, show all" });

    fireEvent.click(grouped);
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Title not filters" }), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(grouped).toHaveFocus();

    fireEvent.click(grouped);
    fireEvent.click(screen.getByRole("button", { name: "Edit in Filters" }));
    expect(props.onOpenFilters).toHaveBeenCalledWith("jobTitle");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("clears every filter", () => {
    const props = renderBar({ remote: true, salaryMin: 100000 });
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(props.lastResult()).toEqual({});
  });

  it.each(["saved", "applied", "hidden"] as const)(
    "shows only the sort menu in %s, and says the filters are kept for All",
    (view) => {
      const props = renderBar({ hideViewed: true, hideStale: true, remote: true }, view);

      expect(screen.queryByRole("button", { name: /^Filters/ })).not.toBeInTheDocument();
      expect(screen.queryByRole("list", { name: "Active filters" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Clear all" })).not.toBeInTheDocument();
      expect(screen.getByText("Your filters apply to the All tab only.")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Sort: Best match" }));
      fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently posted" }));
      expect(props.onSortChange).toHaveBeenCalledWith("posted");
      expect(props.onFiltersChange).not.toHaveBeenCalled();
    }
  );

  it("says nothing about filters outside All when there are none", () => {
    renderBar({}, "applied");
    expect(screen.queryByText("Your filters apply to the All tab only.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sort: Best match" })).toBeInTheDocument();
  });

  it("moves focus to the next chip after a removal, else the previous one, then to Filters", () => {
    const props = renderBar({ datePosted: "week", titleExcludes: ["Senior", "Lead"], remote: true });

    fireEvent.click(screen.getByRole("button", { name: "Remove Title not filters (2)" }));
    props.rerender({ datePosted: "week", remote: true });
    expect(screen.getByRole("button", { name: "Remove Remote" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }));
    props.rerender({ datePosted: "week" });
    // The last chip went away: its previous neighbour.
    expect(screen.getByRole("button", { name: "Remove Past week" })).toHaveFocus();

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
      filters: { remote: true, titleExcludes: ["Senior", "Lead"], sources: ["jsearch"] },
      sort: "match",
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

  it("names the search after the first search and Location country, and sums up what is saved on one line", () => {
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Save search" }));

    const dialog = screen.getByRole("dialog", { name: "Save this search" });
    expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue("React developer in Argentina");
    expect(within(dialog).getByText("Saving with an existing name replaces it.")).toBeInTheDocument();
    // Counts are values: two title exclusions and Remote make 3 filters.
    expect(within(dialog).getByText("2 searches · Argentina, Brazil · 3 filters · Sorted by Best match")).toBeInTheDocument();
    expect(within(dialog).queryByRole("list")).not.toBeInTheDocument();
    expect(dialog).not.toHaveTextContent(/jsearch/i);
    expect(dialog).not.toHaveAttribute("aria-describedby");
  });

  it("shows the searches, the Location and the grouped filters under Show details", () => {
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Save search" }));
    const dialog = screen.getByRole("dialog", { name: "Save this search" });

    const toggle = within(dialog).getByRole("button", { name: "Show details" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(within(dialog).getByRole("button", { name: "Hide details" })).toHaveAttribute("aria-expanded", "true");

    const items = (name: string) =>
      within(within(dialog).getByRole("list", { name })).getAllByRole("listitem").map((item) => item.textContent);
    expect(items("Searches")).toEqual(["React developer", "TypeScript"]);
    expect(items("Location")).toEqual(["Argentina", "Brazil"]);
    expect(items("Filters")).toEqual(["Title not: Senior, Lead", "Remote"]);
  });

  it("saves under the typed name and closes", async () => {
    const props = renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Save search" }));
    const dialog = screen.getByRole("dialog", { name: "Save this search" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Name" }), { target: { value: "  Remote React  " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(props.onSave).toHaveBeenCalledWith("Remote React"), SLOW);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), SLOW);
  });

  it("cuts the default name to 80 characters, and uses the search alone without a Location", () => {
    const long = "x".repeat(78);
    renderButton({ queries: [long] });
    fireEvent.click(screen.getByRole("button", { name: "Save search" }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue(`${long} i`);
    expect(defaultSearchName(["React"], [])).toBe("React");
    expect(defaultSearchName([], ["AR"])).toBe("");
  });

  it("says No location and No filters when none are set", () => {
    renderButton({ filters: {}, locations: [], queries: ["React"] });
    fireEvent.click(screen.getByRole("button", { name: "Save search" }));
    expect(screen.getByText("1 search · No location · No filters · Sorted by Best match")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("React");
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

describe("parseSalaryAmount", () => {
  // The same answer in both locales: the separators' positions decide, not the locale.
  it.each<[string, number | null | undefined]>([
    ["2000000", 2_000_000],
    ["2,000,000", 2_000_000],
    ["2.000.000", 2_000_000],
    ["80.000", 80_000],
    ["80,000", 80_000],
    ["2.500", 2_500],
    ["2,500", 2_500],
    ["1.500.000,00", 1_500_000],
    ["1,500,000.00", 1_500_000],
    ["ARS 2.000.000", 2_000_000],
    ["$80,000", 80_000],
    ["R$ 10.000", 10_000],
    ["2.000.000 ARS", 2_000_000],
    ["1'000'000", 1_000_000],
    ["2 000 000", 2_000_000],
    [" 80 000 ", 80_000],
    ["80k", 80_000],
    ["80K", 80_000],
    ["1,5M", 1_500_000],
    ["1.5m", 1_500_000],
    ["2,5k", 2_500],
    ["1.500k", 1_500],
    ["1,5", 2],
    ["1.5", 2],
    ["0", 0],
    ["", undefined],
    ["   ", undefined],
    ["1.", null],
    ["1.5.6", null],
    ["1,500.000,5", null],
    ["2b", null],
    ["-5", null],
    ["abc", null],
    ["ARS", null],
    ["99999999999999999999", null],
    ["99999999999m", null],
  ])("reads %p as %p in en-US and es-AR", (text, amount) => {
    expect(parseSalaryAmount(text, "en-US")).toBe(amount);
    expect(parseSalaryAmount(text, "es-AR")).toBe(amount);
  });

  it("leaves to the locale only a 3-digit tail after more than 3 digits", () => {
    expect(parseSalaryAmount("1234,567", "es-AR")).toBe(1235);
    expect(parseSalaryAmount("1234,567", "en-US")).toBeNull();
    expect(parseSalaryAmount("1234.567", "en-US")).toBe(1235);
    expect(parseSalaryAmount("1234.567", "es-AR")).toBeNull();
  });

  it("groups amounts for the field in the locale's way", () => {
    expect(formatAmountInput(2_000_000, "en-US")).toBe("2,000,000");
    expect(formatAmountInput(2_000_000, "es-AR")).toBe("2.000.000");
    expect(parseSalaryAmount(formatAmountInput(1_500, "es-AR"), "es-AR")).toBe(1_500);
  });
});

describe("JobFiltersPanel", () => {
  type PanelProps = React.ComponentProps<typeof JobFiltersPanel>;
  type PanelOptions = Partial<Omit<PanelProps, "children">>;

  const GUEST: JobsAccess = { guest: true, signedIn: false, requestAccess: jest.fn() };

  const renderPanel = (overrides: PanelOptions = {}, access: JobsAccess = MEMBER_ACCESS) => {
    const props: Omit<PanelProps, "children"> = {
      id: "filters-panel",
      open: true,
      onClose: jest.fn(),
      filters: {},
      onFiltersChange: jest.fn(),
      facets: FACETS,
      total: 42,
      ...overrides,
    };
    // A fresh SWR cache per test (salary options), kept across rerenders.
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <JobsAccessContext.Provider value={access}>{children}</JobsAccessContext.Provider>
      </SWRConfig>
    );
    const ui = (next: PanelOptions = {}) => (
      <>
        {/* The toolbar's Filters button, which the panel gives focus back to; it points at the panel while open. */}
        <button
          type="button"
          aria-controls={(next.open ?? props.open) ? "filters-panel" : undefined}
          aria-expanded={next.open ?? props.open}
        >
          Filters
        </button>
        <JobFiltersPanel {...props} {...next}>
          <p>Job list</p>
        </JobFiltersPanel>
      </>
    );
    const view = render(ui(), { wrapper });
    return { props, ...view, rerender: (next: PanelOptions) => view.rerender(ui(next)) };
  };

  const panel = () => within(screen.getByRole("region", { name: "Filters" }));
  const groupOf = (title: string) => {
    const summary = screen
      .getAllByText(title)
      .map((element) => element.closest("summary"))
      .find(Boolean);
    if (!summary?.parentElement) throw new Error(`No group ${title}`);
    return summary.parentElement as HTMLDetailsElement;
  };
  const summaryOf = (title: string) => groupOf(title).querySelector("summary") as HTMLElement;
  /** A chip of a single-choice row (date posted, years). */
  const radio = (name: string | RegExp) => screen.getByRole("radio", { name });
  /** The last filters the panel applied (after its pause). */
  const applied = (props: Omit<PanelProps, "children">, expected: JobSearchFilters) =>
    waitFor(() => expect(props.onFiltersChange).toHaveBeenLastCalledWith(expected), SLOW);

  it("is a labelled panel of five collapsible groups, Results open, with no category nav and no filter search", () => {
    renderPanel();
    expect(screen.getByText("Job list")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Filters" })).toHaveAttribute("id", "filters-panel");

    const summaries = Array.from(document.querySelectorAll("#filters-panel details > summary"));
    expect(summaries.map((summary) => summary.firstElementChild?.textContent)).toEqual([
      "Results",
      "Role",
      "Location",
      "Pay",
      "Company",
    ]);
    expect(groupOf("Results").open).toBe(true);
    for (const title of ["Role", "Location", "Pay", "Company"]) expect(groupOf(title).open).toBe(false);

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Search filters" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Show / })).not.toBeInTheDocument();
  });

  it("lays its groups flat with a divider between them, not as cards inside its border", () => {
    renderPanel();
    const wrappers = Array.from(document.querySelectorAll("#filters-panel details")).map(
      (details) => details.parentElement as HTMLElement
    );
    expect(wrappers).toHaveLength(5);
    expect(wrappers[0]).toHaveStyle({ borderTopWidth: "0px" });
    for (const wrapper of wrappers.slice(1)) expect(wrapper).toHaveStyle({ borderTopWidth: "1px" });
  });

  it("comes before the page in the DOM and on its left, so Tab reaches it without the job cards", () => {
    renderPanel();
    const region = screen.getByRole("region", { name: "Filters" });
    const results = screen.getByText("Job list");
    expect(region.compareDocumentPosition(results) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The slot around the panel is the row's first box, and nothing reorders it.
    const row = results.parentElement!.parentElement!;
    expect(row.firstElementChild).toContainElement(region);
    expect(row.firstElementChild).not.toHaveStyle({ order: "1" });
  });

  it("has the edge tab every open side panel has: it closes the panel, and a closed panel has none", () => {
    const { props, rerender } = renderPanel();
    // Two buttons close it: the edge tab beside the panel, and the X in its header.
    const [close] = screen.getAllByRole("button", { name: "Close filters" }).filter((button) => button.hasAttribute("data-edge-toggle"));
    expect(close).toHaveAttribute("aria-expanded", "true");
    expect(close).toHaveAttribute("aria-controls", "filters-panel");
    // Beside the panel, not in it.
    expect(screen.getByRole("region", { name: "Filters" })).not.toContainElement(close);
    expect(panel().getByRole("button", { name: "Close filters" })).toBeInTheDocument();
    fireEvent.click(close);
    expect(props.onClose).toHaveBeenCalledTimes(1);

    rerender({ open: false });
    // Nothing at the page's edge brings it back: the Filters button does.
    // (Its X goes with the panel's slide.)
    expect(document.querySelector("[data-edge-toggle]")).toBeNull();
    expect(screen.queryByRole("button", { name: /^(Hide|Show|Open) filters$/ })).not.toBeInTheDocument();
  });

  it("starts closed with no edge button at all", () => {
    renderPanel({ open: false });
    expect(screen.queryByRole("button", { name: /(Hide|Show|Open|Close) filters$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument();
  });

  it("counts the active values of each group and opens the groups that have any", () => {
    renderPanel({ filters: { titleExcludes: ["Senior", "Lead"], remote: true, sources: ["fixture"] } });
    expect(summaryOf("Role")).toHaveTextContent(/^Role2$/);
    expect(summaryOf("Location")).toHaveTextContent(/^Location1$/);
    expect(summaryOf("Pay")).toHaveTextContent(/^Pay$/);
    expect(groupOf("Role").open).toBe(true);
    expect(groupOf("Location").open).toBe(true);
    expect(groupOf("Company").open).toBe(false);
  });

  it("shows the live job count in the header, and announces it once it settles", async () => {
    const { props, rerender } = renderPanel({ total: 1234 });
    /** The count next to the title. */
    const count = () => screen.getByRole("heading", { name: "Filters" }).nextElementSibling;
    expect(count()).toHaveTextContent(/^1,234 jobs$/);
    expect(screen.getByRole("status")).toHaveTextContent("1234 matching jobs");

    // A change waits: the old count stays (dimmed) and nothing is announced until the new list counts it.
    fireEvent.click(radio("Past week"));
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(count()).toHaveTextContent(/^1,234 jobs$/);
    await applied(props, { datePosted: "week" });
    rerender({ filters: { datePosted: "week" }, total: null });
    expect(count()).toHaveTextContent(/^1,234 jobs$/);
    expect(screen.getByRole("status")).toHaveTextContent("");
    rerender({ filters: { datePosted: "week" }, total: 1 });
    expect(count()).toHaveTextContent(/^1 job$/);
    expect(screen.getByRole("status")).toHaveTextContent("1 matching job");
  });

  it("says the count is of the newest jobs when the board cut its list", () => {
    renderPanel({ total: 45, newestOf: 1987 });
    const count = screen.getByRole("heading", { name: "Filters" }).nextElementSibling;
    expect(count).toHaveTextContent(/^45 jobsof the newest 1,987$/);
    expect(screen.getByRole("status")).toHaveTextContent("45 matching jobs of the newest 1,987");
  });

  it("applies changes as they are made, once per pause, with no staged copy", async () => {
    jest.useFakeTimers();
    try {
      const { props } = renderPanel();
      fireEvent.click(screen.getByRole("switch", { name: "Hide jobs that may be closed" }));
      fireEvent.click(screen.getByRole("switch", { name: "Hide jobs I've viewed" }));
      fireEvent.click(screen.getByRole("switch", { name: "Hide jobs that may be closed" }));
      fireEvent.click(screen.getByRole("switch", { name: "Hide jobs that may be closed" }));
      await act(async () => {
        await jest.advanceTimersByTimeAsync(FILTER_APPLY_DEBOUNCE_MS - 1);
      });
      expect(props.onFiltersChange).not.toHaveBeenCalled();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1);
      });
      expect(props.onFiltersChange).toHaveBeenCalledTimes(1);
      expect(props.onFiltersChange).toHaveBeenCalledWith({ hideStale: true, hideViewed: true });
    } finally {
      jest.useRealTimers();
    }
  });

  it("chooses one date window with chips, Last 2 months by default", async () => {
    const { props } = renderPanel();
    const dates = within(screen.getByRole("radiogroup", { name: "Date posted" }));
    expect(dates.getAllByRole("radio").map((button) => button.textContent)).toEqual([
      "Past 24 hours",
      "Past 3 days",
      "Past week",
      "Past 2 weeks",
      "Past month",
      "Last 2 months",
      "Any time",
    ]);
    expect(dates.getByRole("radio", { name: "Last 2 months (default)" })).toHaveAttribute("aria-checked", "true");
    expect(dates.getByRole("radio", { name: "Past week" })).not.toHaveAttribute("aria-pressed");
    expect(screen.getByText("A time window leaves out jobs without a posted date.")).toBeInTheDocument();

    fireEvent.click(dates.getByRole("radio", { name: "Past week" }));
    expect(dates.getByRole("radio", { name: "Past week" })).toHaveAttribute("aria-checked", "true");
    expect(dates.getByRole("radio", { name: "Last 2 months (default)" })).toHaveAttribute("aria-checked", "false");
    await applied(props, { datePosted: "week" });

    fireEvent.click(dates.getByRole("radio", { name: "Any time" }));
    await applied(props, { datePosted: "any" });
    fireEvent.click(dates.getByRole("radio", { name: "Last 2 months (default)" }));
    await applied(props, {});
  });

  it("moves a single choice with the arrow keys, one tab stop per row", async () => {
    const { props } = renderPanel();
    const dates = within(screen.getByRole("radiogroup", { name: "Date posted" }));
    const tabStops = () => dates.getAllByRole("radio").filter((button) => button.tabIndex === 0);
    expect(tabStops()).toEqual([dates.getByRole("radio", { name: "Last 2 months (default)" })]);

    fireEvent.keyDown(dates.getByRole("radio", { name: "Last 2 months (default)" }), { key: "ArrowRight" });
    expect(dates.getByRole("radio", { name: "Any time" })).toHaveAttribute("aria-checked", "true");
    expect(dates.getByRole("radio", { name: "Any time" })).toHaveFocus();
    expect(tabStops()).toEqual([dates.getByRole("radio", { name: "Any time" })]);
    // It wraps around, both ways.
    fireEvent.keyDown(dates.getByRole("radio", { name: "Any time" }), { key: "ArrowDown" });
    expect(dates.getByRole("radio", { name: "Past 24 hours" })).toHaveFocus();
    fireEvent.keyDown(dates.getByRole("radio", { name: "Past 24 hours" }), { key: "ArrowLeft" });
    fireEvent.keyDown(dates.getByRole("radio", { name: "Any time" }), { key: "ArrowUp" });
    expect(dates.getByRole("radio", { name: "Last 2 months (default)" })).toHaveFocus();
    fireEvent.keyDown(dates.getByRole("radio", { name: "Last 2 months (default)" }), { key: "ArrowLeft" });
    expect(dates.getByRole("radio", { name: "Past month" })).toHaveAttribute("aria-checked", "true");
    await applied(props, { datePosted: "month" });

    // Other keys are left alone.
    fireEvent.keyDown(dates.getByRole("radio", { name: "Past month" }), { key: "a" });
    expect(dates.getByRole("radio", { name: "Past month" })).toHaveAttribute("aria-checked", "true");
  });

  it("chooses the workplace with a segmented control that shows each count", async () => {
    const { props } = renderPanel();
    fireEvent.click(summaryOf("Location"));
    const workplace = within(screen.getByRole("group", { name: "Workplace" }));
    expect(workplace.getByRole("button", { name: "Any, 40 jobs" })).toHaveAttribute("aria-pressed", "true");
    const remote = workplace.getByRole("button", { name: "Remote, 25 jobs" });
    expect(remote).toHaveTextContent(/^Remote25$/);

    fireEvent.click(remote);
    expect(remote).toHaveAttribute("aria-pressed", "true");
    await applied(props, { remote: true });
    fireEvent.click(workplace.getByRole("button", { name: "On-site, 15 jobs" }));
    await applied(props, { remote: false });
    fireEvent.click(workplace.getByRole("button", { name: "Any, 40 jobs" }));
    await applied(props, {});
  });

  it("toggles match tiers, seniorities and job types as chips with counts, in their own order", async () => {
    const { props } = renderPanel();
    const tiers = within(screen.getByRole("group", { name: "Match score" }));
    fireEvent.click(tiers.getByRole("button", { name: "Not scored, 25 jobs" }));
    fireEvent.click(tiers.getByRole("button", { name: "Strong match, 5 jobs" }));
    expect(tiers.getByRole("button", { name: "Strong match, 5 jobs" })).toHaveAttribute("aria-pressed", "true");
    expect(tiers.getByRole("button", { name: "Good match, 8 jobs" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Strong match is 80+, good 60-79, stretch under 60.")).toBeInTheDocument();

    fireEvent.click(summaryOf("Role"));
    const seniority = within(screen.getByRole("group", { name: "Seniority" }));
    fireEvent.click(seniority.getByRole("button", { name: "Senior, 9 jobs" }));
    fireEvent.click(seniority.getByRole("button", { name: "Entry level, 6 jobs" }));
    expect(screen.getByText("Based on the job title.")).toBeInTheDocument();
    const types = within(screen.getByRole("group", { name: "Job type" }));
    fireEvent.click(types.getByRole("button", { name: "Contract, 5 jobs" }));
    fireEvent.click(types.getByRole("button", { name: "Full-time, 30 jobs" }));
    // Pressing a chosen chip again lets it go.
    fireEvent.click(types.getByRole("button", { name: "Contract, 5 jobs" }));
    expect(types.getByRole("button", { name: "Contract, 5 jobs" })).toHaveAttribute("aria-pressed", "false");

    await applied(props, {
      employmentTypes: ["FULLTIME"],
      seniorities: ["entry", "senior"],
      matchTiers: ["strong", "unscored"],
    });
  });

  it("caps the years of experience with chips, keeping a value from the URL that is not offered", async () => {
    const { props } = renderPanel({ filters: { maxYearsExperience: 6 } });
    const years = within(screen.getByRole("radiogroup", { name: "Years of experience, at most" }));
    expect(years.getAllByRole("radio").map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual([
      "Any",
      "No experience required",
      "Up to 1 year",
      "Up to 2 years",
      "Up to 3 years",
      "Up to 4 years",
      "Up to 5 years",
      "Up to 6 years",
      "Up to 7 years",
      "Up to 10 years",
    ]);
    expect(years.getByRole("radio", { name: "Up to 6 years" })).toHaveAttribute("aria-checked", "true");
    expect(years.getByRole("radio", { name: "Up to 2 years" })).toHaveTextContent(/^2$/);
    expect(screen.getByText("Jobs that don't say how many years they require are kept.")).toBeInTheDocument();

    fireEvent.click(years.getByRole("radio", { name: "Up to 2 years" }));
    await applied(props, { maxYearsExperience: 2 });
    fireEvent.click(years.getByRole("radio", { name: "No experience required" }));
    await applied(props, { maxYearsExperience: 0 });
    fireEvent.keyDown(years.getByRole("radio", { name: "No experience required" }), { key: "ArrowLeft" });
    expect(years.getByRole("radio", { name: "Any" })).toHaveFocus();
    await applied(props, {});
  });

  it("hides closed and viewed jobs with two switches, and says where applied jobs are", async () => {
    const { props } = renderPanel({ filters: { hideViewed: true } });
    const exclude = within(screen.getByRole("group", { name: "Exclude" }));
    expect(exclude.getByRole("switch", { name: "Hide jobs I've viewed" })).toBeChecked();
    expect(exclude.queryByRole("switch", { name: "Hide jobs I've applied to" })).not.toBeInTheDocument();
    expect(screen.getByText("Jobs you applied to are in the Applied tab.")).toBeInTheDocument();

    fireEvent.click(exclude.getByRole("switch", { name: "Hide jobs that may be closed" }));
    fireEvent.click(exclude.getByRole("switch", { name: "Hide jobs I've viewed" }));
    await applied(props, { hideStale: true });
  });

  it("adds title terms with Enter, a comma or leaving the field, and removes the last one with Backspace", async () => {
    const { props } = renderPanel();
    fireEvent.click(summaryOf("Role"));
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
    await applied(props, { titleExcludes: ["Senior"] });

    act(() => input.focus());
    fireEvent.change(input, { target: { value: "Staff" } });
    act(() => input.blur());
    await applied(props, { titleExcludes: ["Senior", "Staff"] });
  });

  it("rejects terms over 60 characters and more than 20 terms, keeping the rest in the input", () => {
    const nineteen = Array.from({ length: 19 }, (_, index) => `t${index}`);
    renderPanel({ filters: { keywordExcludes: nineteen } });
    const mentions = screen.getByRole("combobox", { name: "Mentions any of" });
    const tooLong = "x".repeat(61);

    fireEvent.change(mentions, { target: { value: tooLong } });
    fireEvent.keyDown(mentions, { key: "Enter" });
    expect(screen.getByText("Use at most 60 characters per term.")).toBeInTheDocument();
    expect(mentions).toHaveValue(tooLong);

    const excludes = screen.getByRole("combobox", { name: "Doesn't mention" });
    fireEvent.change(excludes, { target: { value: `PHP, ${tooLong}, Ruby, Go` } });
    // PHP fills the 20th place; the long term and Ruby stay, with the unfinished "Go".
    expect(screen.getByTitle("Remove PHP")).toBeInTheDocument();
    expect(excludes).toHaveValue(`${tooLong}, Ruby, Go`);
    expect(screen.getByText("You can add up to 20 terms here.")).toBeInTheDocument();
  });

  it("suggests facet locations and companies, keeps commas inside them, and allows free text", async () => {
    const { props } = renderPanel();
    fireEvent.click(summaryOf("Location"));
    const location = screen.getByRole("combobox", { name: "City or area" });

    fireEvent.change(location, { target: { value: "ber" } });
    const option = await screen.findByRole("option", { name: /Berlin, Germany/ }, SLOW);
    expect(option).toHaveTextContent("9");
    fireEvent.click(option);
    fireEvent.change(location, { target: { value: "Lisbon, Portugal" } });
    fireEvent.keyDown(location, { key: "Enter" });

    fireEvent.click(summaryOf("Company"));
    const hide = screen.getByRole("combobox", { name: "Hide these companies" });
    fireEvent.change(hide, { target: { value: "acme" } });
    fireEvent.click(await screen.findByRole("option", { name: /Acme, Inc\./ }, SLOW));
    expect(screen.getByText("Pick a suggestion or type a name and press Enter.")).toBeInTheDocument();

    await applied(props, {
      locations: ["Berlin, Germany", "Lisbon, Portugal"],
      excludeCompanies: ["Acme, Inc."],
    });
  });

  it("filters by the countries a job is open to, with facet counts first, and can leave out worldwide jobs", async () => {
    const { props } = renderPanel();
    fireEvent.click(summaryOf("Location"));
    expect(
      screen.getByText(
        "Remote jobs open to candidates in these countries, and on-site jobs located there. " +
          "3 remote jobs don't say who can apply and are left out once you choose a country."
      )
    ).toBeInTheDocument();
    const open = screen.getByRole("combobox", { name: "Open to candidates in" });

    act(() => open.focus());
    fireEvent.mouseDown(open);
    const offered = await screen.findAllByRole("option", {}, SLOW);
    expect(offered.slice(0, 3).map((option) => option.textContent)).toEqual(["Argentina6", "Brazil2", "Afghanistan"]);
    fireEvent.click(screen.getByRole("option", { name: /^Argentina/ }));
    fireEvent.change(open, { target: { value: "germ" } });
    fireEvent.click(await screen.findByRole("option", { name: "Germany" }, SLOW));

    const worldwide = screen.getByRole("switch", { name: "Include jobs open worldwide, 14 jobs" });
    expect(worldwide).toBeChecked();
    fireEvent.click(worldwide);
    expect(worldwide).not.toBeChecked();
    await applied(props, { eligibleCountries: ["AR", "DE"], excludeWorldwide: true });

    fireEvent.click(screen.getByTitle("Remove Germany"));
    fireEvent.click(worldwide);
    await applied(props, { eligibleCountries: ["AR"] });
  });

  it("keeps the remote jobs that don't say who can apply when asked, and stops calling them left out", async () => {
    const { props } = renderPanel();
    fireEvent.click(summaryOf("Location"));
    const unknown = screen.getByRole("switch", { name: "Include jobs that don't say who can apply, 3 jobs" });
    expect(unknown).not.toBeChecked();
    expect(screen.getByText(/3 remote jobs don't say who can apply and are left out/)).toBeInTheDocument();

    fireEvent.click(unknown);
    expect(unknown).toBeChecked();
    expect(screen.queryByText(/left out once you choose a country/)).not.toBeInTheDocument();
    await applied(props, { includeUnknownReach: true });

    fireEvent.click(unknown);
    expect(unknown).not.toBeChecked();
    await applied(props, {});
  });

  describe("Salary", () => {
    const currencyField = () => screen.getByRole("combobox", { name: "Currency" });
    const amountField = (period: "month" | "year" = "year") =>
      screen.getByRole("textbox", { name: period === "month" ? "Minimum per month" : "Minimum per year" });
    /** Types an amount and leaves the field (amounts are read on blur). */
    const enterAmount = (text: string, period: "month" | "year" = "year") => {
      const field = amountField(period);
      act(() => field.focus());
      fireEvent.change(field, { target: { value: text } });
      fireEvent.blur(field);
    };
    const renderPay = (overrides: PanelOptions = {}) => {
      const view = renderPanel(overrides);
      groupOf("Pay").open = true;
      return view;
    };

    it("starts in the user's currency, suggests amounts per period, and never re-reads an amount for a new currency or period", async () => {
      const { props } = renderPay();

      await waitFor(() => expect(currencyField()).toHaveValue("Argentine Peso (ARS)"), SLOW);
      expect(api.getSalaryOptions).toHaveBeenCalledWith({ currency: undefined, period: "year" });
      expect(screen.getByRole("group", { name: "Salary period" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Per year" })).toHaveAttribute("aria-pressed", "true");

      fireEvent.click(screen.getByRole("button", { name: "Per month" }));
      const suggested = await screen.findByRole("group", { name: "Suggested amounts per month" }, SLOW);
      expect(within(suggested).getAllByRole("button").map((button) => plain(button.textContent))).toEqual([
        "ARS 270K",
        "ARS 470K",
        "ARS 680K",
        "ARS 1.1M",
        "ARS 1.6M",
      ]);
      fireEvent.click(within(suggested).getByRole("button", { name: /1\.1M/ }));
      expect(amountField("month")).toHaveValue("1,100,000");
      expect(within(suggested).getByRole("button", { name: /1\.1M/ })).toHaveAttribute("aria-pressed", "true");
      await applied(props, { salaryMin: 1100000, salaryCurrency: "ARS", salaryPeriod: "month" });

      // A new period clears the amount instead of reading it per year.
      fireEvent.click(screen.getByRole("button", { name: "Per year" }));
      expect(amountField()).toHaveValue("");
      await applied(props, {});
      enterAmount("2m");
      expect(amountField()).toHaveValue("2,000,000");
      await applied(props, { salaryMin: 2000000, salaryCurrency: "ARS" });

      // So does a new currency.
      act(() => currencyField().focus());
      fireEvent.change(currencyField(), { target: { value: "euro" } });
      fireEvent.click(await screen.findByRole("option", { name: "Euro (EUR)" }, SLOW));
      expect(amountField()).toHaveValue("");
      expect(await screen.findByRole("button", { name: "€46K" }, SLOW)).toBeInTheDocument();
      enterAmount("45,000");
      await applied(props, { salaryMin: 45000, salaryCurrency: "EUR" });
    });

    it("restores a saved currency, period and amount", async () => {
      renderPay({ filters: { salaryMin: 2000000, salaryCurrency: "ARS", salaryPeriod: "month" } });

      expect(amountField("month")).toHaveValue("2,000,000");
      expect(screen.getByRole("button", { name: "Per month" })).toHaveAttribute("aria-pressed", "true");
      await waitFor(() => expect(currencyField()).toHaveValue("Argentine Peso (ARS)"), SLOW);
      expect(api.getSalaryOptions).toHaveBeenCalledWith({ currency: "ARS", period: "month" });
      expect(summaryOf("Pay")).toHaveTextContent(/^Pay1$/);
    });

    it("reads the amount when the field is left or Enter is pressed, never while typing", async () => {
      const { props } = renderPay();
      await waitFor(() => expect(amountField()).toBeEnabled(), SLOW);
      const field = amountField();
      act(() => field.focus());

      fireEvent.change(field, { target: { value: "1," } });
      fireEvent.change(field, { target: { value: "1,5" } });
      fireEvent.change(field, { target: { value: "1,5m" } });
      expect(field).toHaveValue("1,5m");
      expect(field).toHaveAttribute("aria-invalid", "false");
      expect(summaryOf("Pay")).toHaveTextContent(/^Pay$/);

      fireEvent.keyDown(field, { key: "Enter" });
      expect(field).toHaveValue("1,500,000");
      await applied(props, { salaryMin: 1500000, salaryCurrency: "ARS" });
      expect(field).toHaveAttribute("inputmode", "text");
    });

    it("keeps the last valid amount while the text cannot be read", async () => {
      const { props } = renderPay();
      await waitFor(() => expect(amountField()).toBeEnabled(), SLOW);
      enterAmount("2.000.000");
      await applied(props, { salaryMin: 2000000, salaryCurrency: "ARS" });

      enterAmount("2 millones");
      expect(amountField()).toHaveValue("2 millones");
      expect(amountField()).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByText("Type the amount in digits, or with k or m: 80k, 1,5m.")).toBeInTheDocument();
      expect(summaryOf("Pay")).toHaveTextContent(/^Pay1$/);
      expect(props.onFiltersChange).toHaveBeenCalledTimes(1);
    });

    it("reads and groups amounts the Argentine way in an es-AR browser", async () => {
      const language = jest.spyOn(window.navigator, "language", "get").mockReturnValue("es-AR");
      try {
        const { props } = renderPay();
        await waitFor(() => expect(amountField()).toBeEnabled(), SLOW);
        enterAmount("1.500.000");
        expect(amountField()).toHaveValue("1.500.000");
        await applied(props, { salaryMin: 1500000, salaryCurrency: "ARS" });
        enterAmount("2,5m");
        expect(amountField()).toHaveValue("2.500.000");
      } finally {
        language.mockRestore();
      }
    });

    it("pins the default currency once an amount is in it", async () => {
      renderPay();
      await waitFor(() => expect(amountField()).toBeEnabled(), SLOW);
      enterAmount("50k");
      api.getSalaryOptions.mockClear();

      fireEvent.click(screen.getByRole("button", { name: "Per month" }));
      await waitFor(() => expect(api.getSalaryOptions).toHaveBeenCalledWith({ currency: "ARS", period: "month" }), SLOW);
      expect(api.getSalaryOptions).not.toHaveBeenCalledWith({ currency: undefined, period: "month" });
      expect(currencyField()).toHaveValue("Argentine Peso (ARS)");
    });

    it("never shows the previous currency's or period's suggestions when a request fails", async () => {
      api.getSalaryOptions.mockImplementation(async (params = {}) => {
        if (params.period === "month") throw apiError(503, "Service unavailable");
        return salaryOptions(params);
      });
      renderPay();
      expect(await screen.findByRole("group", { name: "Suggested amounts per year" }, SLOW)).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Per month" }));
      await waitFor(() => expect(api.getSalaryOptions).toHaveBeenCalledWith({ currency: "ARS", period: "month" }), SLOW);
      await waitFor(() => expect(screen.queryByRole("group", { name: /Suggested amounts/ })).not.toBeInTheDocument(), SLOW);
      expect(screen.getByText("Could not load the currencies and suggested amounts.")).toBeInTheDocument();
      expect(screen.queryByText("Service unavailable")).not.toBeInTheDocument();
    });

    it("lets the user leave a currency the backend does not know (an old link)", async () => {
      api.getSalaryOptions.mockImplementation(async (params = {}) => {
        if (params.currency === "XAU") {
          throw apiError(400, { statusCode: 400, code: "UNKNOWN_CURRENCY", message: "Unknown currency" });
        }
        return salaryOptions(params);
      });
      const { props } = renderPay({ filters: { salaryMin: 10, salaryCurrency: "XAU" } });

      expect(
        await screen.findByText(
          "Salaries in that currency cannot be compared yet. Choose another currency for the salary filter.",
          {},
          SLOW
        )
      ).toBeInTheDocument();
      expect(currencyField()).toHaveValue("Gold (XAU)");
      act(() => currencyField().focus());
      fireEvent.change(currencyField(), { target: { value: "euro" } });
      fireEvent.click(await screen.findByRole("option", { name: "Euro (EUR)" }, SLOW));
      enterAmount("3k");
      await applied(props, { salaryMin: 3000, salaryCurrency: "EUR" });
    });

    it("falls back to USD and explains why when the options cannot be loaded", async () => {
      api.getSalaryOptions.mockRejectedValue(
        apiError(400, { statusCode: 400, code: "UNKNOWN_CURRENCY", message: "Unknown currency" })
      );
      const { props } = renderPay();

      expect(
        await screen.findByText(
          "Salaries in that currency cannot be compared yet. Choose another currency for the salary filter.",
          {},
          SLOW
        )
      ).toBeInTheDocument();
      expect(currencyField()).toHaveValue("US Dollar (USD)");
      enterAmount("100k");
      await applied(props, { salaryMin: 100000 });
    });

    it("asks only for jobs that list a salary, and credits the exchange rates", async () => {
      const { props } = renderPay();
      expect(screen.getByRole("group", { name: "Minimum salary" })).toBeInTheDocument();
      expect(screen.getByText(/Other currencies are converted with daily exchange rates\./)).toBeInTheDocument();
      const rates = screen.getByRole("link", { name: "Rates By Exchange Rate API" });
      expect(rates).toHaveAttribute("href", "https://www.exchangerate-api.com");
      expect(rates).toHaveAttribute("target", "_blank");
      expect(rates).toHaveAttribute("rel", "noopener");

      fireEvent.click(screen.getByRole("switch", { name: "Only jobs that list a salary, 12 jobs" }));
      await applied(props, { salaryRequired: true });
    });
  });

  it("shows filters changed elsewhere (a toolbar chip, Back)", async () => {
    const { props, rerender } = renderPanel({ filters: { remote: true, datePosted: "week" } });
    expect(radio("Past week")).toHaveAttribute("aria-checked", "true");

    rerender({ filters: { datePosted: "day" } });
    expect(radio("Past 24 hours")).toHaveAttribute("aria-checked", "true");
    expect(summaryOf("Location")).toHaveTextContent(/^Location$/);

    // A change of its own waits: filters applied meanwhile do not undo it, and it does not undo them.
    fireEvent.click(radio("Past month"));
    rerender({ filters: { datePosted: "day", hideStale: true } });
    expect(radio("Past month")).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("switch", { name: "Hide jobs that may be closed" })).toBeChecked();
    await applied(props, { datePosted: "month", hideStale: true });
  });

  it("keeps a toolbar chip's x made while a change of its own waits", async () => {
    jest.useFakeTimers();
    try {
      const { props, rerender } = renderPanel({ filters: { remote: true, seniorities: ["senior"], datePosted: "week" } });
      fireEvent.click(screen.getByRole("switch", { name: "Hide jobs that may be closed" }));
      // The toolbar removes Remote and the seniority before the panel's pause ends.
      rerender({ filters: { datePosted: "week" } });
      expect(summaryOf("Location")).toHaveTextContent(/^Location$/);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(FILTER_APPLY_DEBOUNCE_MS);
      });
      expect(props.onFiltersChange).toHaveBeenCalledTimes(1);
      expect(props.onFiltersChange).toHaveBeenCalledWith({ datePosted: "week", hideStale: true });
    } finally {
      jest.useRealTimers();
    }
  });

  it("clears every value at once, then focuses its title; Clear all is off without values", async () => {
    const { props } = renderPanel({ filters: { remote: true, titleExcludes: ["Lead"], salaryMin: 50000 } });
    const clear = panel().getByRole("button", { name: "Clear all" });
    fireEvent.click(clear);
    expect(clear).toBeDisabled();
    expect(screen.getByRole("heading", { name: "Filters" })).toHaveFocus();
    expect(summaryOf("Role")).toHaveTextContent(/^Role$/);
    await applied(props, {});
  });

  it("applies a change still waiting when it closes, and gives focus back to the Filters button", async () => {
    const { props, rerender } = renderPanel();
    fireEvent.click(radio("Past week"));
    expect(props.onFiltersChange).not.toHaveBeenCalled();
    act(() => radio("Past week").focus());

    fireEvent.click(panel().getByRole("button", { name: "Close filters" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    rerender({ open: false });
    expect(screen.getByRole("button", { name: "Filters" })).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument(), SLOW);
    expect(props.onFiltersChange).toHaveBeenCalledTimes(1);
    expect(props.onFiltersChange).toHaveBeenCalledWith({ datePosted: "week" });
  });

  it("closes on Escape, unless an open list inside takes it", async () => {
    const { props } = renderPanel();
    fireEvent.click(summaryOf("Location"));
    const open = screen.getByRole("combobox", { name: "Open to candidates in" });
    act(() => open.focus());
    fireEvent.mouseDown(open);
    await screen.findAllByRole("option", {}, SLOW);
    fireEvent.keyDown(open, { key: "Escape" });
    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(radio("Past week"), { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("finishes closing after its slide", async () => {
    jest.useFakeTimers();
    try {
      const onExited = jest.fn();
      const { rerender } = renderPanel({ onExited });
      rerender({ open: false, onExited });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(createAppTheme().tokens.motion.slow - 1);
      });
      expect(onExited).not.toHaveBeenCalled();
      expect(screen.getByRole("region", { name: "Filters" })).toBeInTheDocument();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1);
      });
      expect(onExited).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it("opens at a toolbar chip's group: it opens, takes focus and its heading is marked for a moment", async () => {
    jest.useFakeTimers();
    try {
      const filters: JobSearchFilters = { salaryMin: 50000, remote: true };
      const { rerender } = renderPanel({ filters, reveal: { category: "salary", key: 1 } });
      const pay = groupOf("Pay");
      expect(pay.open).toBe(true);
      expect(summaryOf("Pay")).toHaveFocus();
      expect(pay.parentElement).toHaveAttribute("data-highlighted", "true");

      await act(async () => {
        await jest.advanceTimersByTimeAsync(HIGHLIGHT_MS);
      });
      expect(pay.parentElement).not.toHaveAttribute("data-highlighted");

      // Another chip while it is open: its closed group opens too.
      expect(groupOf("Company").open).toBe(false);
      rerender({ filters, reveal: { category: "company", key: 2 } });
      expect(groupOf("Company").open).toBe(true);
      expect(summaryOf("Company")).toHaveFocus();
      expect(groupOf("Company").parentElement).toHaveAttribute("data-highlighted", "true");
      expect(pay.parentElement).not.toHaveAttribute("data-highlighted");
    } finally {
      jest.useRealTimers();
    }
  });

  it("takes focus when it floats over the results, and leaves it on the Filters button when docked", () => {
    const floating = renderPanel();
    expect(screen.getByRole("heading", { name: "Filters" })).toHaveFocus();
    floating.unmount();

    const original = global.ResizeObserver;
    // The row is 1200px wide: the panel docks.
    global.ResizeObserver = jest.fn().mockImplementation((callback: ResizeObserverCallback) => ({
      observe: () => callback([{ contentRect: { width: 1200 } } as ResizeObserverEntry], {} as ResizeObserver),
      unobserve: jest.fn(),
      disconnect: jest.fn(),
    }));
    try {
      const docked = renderPanel({ open: false });
      act(() => screen.getByRole("button", { name: "Filters" }).focus());
      docked.rerender({ open: true });
      expect(screen.getByRole("region", { name: "Filters" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Filters" })).toHaveFocus();
    } finally {
      global.ResizeObserver = original;
    }
  });

  it("locks Match score and Hide jobs I've viewed for a visitor of the board", () => {
    renderPanel({}, GUEST);
    expect(screen.queryByRole("button", { name: /^Strong match/ })).not.toBeInTheDocument();
    const match = within(screen.getByRole("group", { name: "Match score" })).getByRole("button", { name: "Match score" });
    expect(match).toHaveAttribute("aria-haspopup", "dialog");
    fireEvent.click(match);
    expect(GUEST.requestAccess).toHaveBeenCalledWith("match");

    expect(screen.queryByRole("switch", { name: "Hide jobs I've viewed" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hide jobs I've viewed" }));
    expect(GUEST.requestAccess).toHaveBeenCalledWith("viewed");
    expect(screen.getByRole("switch", { name: "Hide jobs that may be closed" })).toBeInTheDocument();
    expect(screen.queryByText("Jobs you applied to are in the Applied tab.")).not.toBeInTheDocument();
  });

  it("works without facets (no counts)", () => {
    renderPanel({ facets: undefined });
    expect(screen.getByRole("button", { name: "Full-time" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remote" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Include jobs open worldwide" })).toBeInTheDocument();
  });

  describe("on a phone", () => {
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

    it("is a full-height sheet whose Show N jobs applies what waits and closes it", async () => {
      const { props, rerender } = renderPanel({ total: 42 });
      const sheet = screen.getByRole("dialog", { name: "Filters" });
      expect(sheet).toHaveAttribute("id", "filters-panel");
      expect(sheet).toHaveStyle({ height: "100%" });
      expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument();
      // The sheet has no edge tab: the Filters button and its X open and close it.
      expect(document.querySelector("[data-edge-toggle]")).toBeNull();
      expect(within(sheet).getByRole("button", { name: "Show 42 jobs" })).toBeInTheDocument();

      fireEvent.click(within(sheet).getByRole("radio", { name: "Past week" }));
      // The count waits for the new list.
      expect(within(sheet).getByRole("button", { name: "Show jobs" })).toBeInTheDocument();
      await applied(props, { datePosted: "week" });
      rerender({ filters: { datePosted: "week" }, total: 7 });
      expect(within(sheet).getByRole("button", { name: "Show 7 jobs" })).toBeInTheDocument();

      fireEvent.click(within(sheet).getByRole("radio", { name: "Past month" }));
      fireEvent.click(within(sheet).getByRole("button", { name: "Show jobs" }));
      // Applied at once, not after the pause.
      expect(props.onFiltersChange).toHaveBeenLastCalledWith({ datePosted: "month" });
      expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    it("opens at a toolbar chip's group", () => {
      renderPanel({ filters: { remote: true }, reveal: { category: "workplace", key: 1 } });
      expect(groupOf("Location").open).toBe(true);
      expect(summaryOf("Location")).toHaveFocus();
    });
  });
});
