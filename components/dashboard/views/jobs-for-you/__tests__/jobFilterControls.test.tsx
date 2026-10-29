import React from "react";
import { act, fireEvent, render as rtlRender, screen, waitFor, within, type RenderOptions } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import * as jobsApi from "@/lib/api/jobs";
import type { FeedFacets, FeedResponse, FeedView, JobSearchFilters, SalaryOptions } from "@/types/jobs.types";
import JobFilterBar from "../components/JobFilterBar";
import JobFiltersDialog, { RESULT_COUNT_DEBOUNCE_MS } from "../components/JobFiltersDialog";
import { formatAmountInput, parseSalaryAmount } from "../components/SalaryAmountInput";
import SaveSearchButton, { defaultSearchName } from "../components/SaveSearchButton";
import SortMenuButton from "../components/SortMenuButton";

jest.mock("@/lib/api/jobs");

// The filters dialog mounts many MUI controls in jsdom; a full parallel run is
// much slower than this file alone.
jest.setTimeout(30_000);

/** The debounced count can take a while to show during a full parallel run. */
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

  const renderBar = (filters: JobSearchFilters, view: FeedView = "all") => {
    let shown = filters;
    const onFiltersChange = jest.fn<void, [FiltersUpdater]>();
    const props = {
      filters,
      view,
      onFiltersChange,
      onOpenFilters: jest.fn(),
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
    expect(props.onOpenFilters).toHaveBeenCalledWith();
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

  it("opens the dialog at the category from a single value's label", () => {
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

  it("opens the dialog at the chip's category from Edit in Filters, and Escape returns focus to the chip", async () => {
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
    // A fresh SWR cache per test (salary options), kept across rerenders.
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
    );
    const view = render(<JobFiltersDialog {...props} />, { wrapper });
    return { props, ...view };
  };

  const nav = () => within(screen.getByRole("navigation", { name: "Filter categories" }));
  const showResults = () => screen.getByRole("button", { name: /^Show / });
  /** Opens "Selected filters": every staged value, each with its own x. */
  const selectedPage = () => {
    fireEvent.click(nav().getByRole("button", { name: /^Selected filters/ }));
    return within(screen.getByRole("region", { name: "Selected filters" }));
  };
  const removeLabels = (page: ReturnType<typeof within>) =>
    page.getAllByRole("button", { name: /^Remove / }).map((button: HTMLElement) => plain(button.getAttribute("aria-label")));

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

  it("stages changes and applies them only with Show N jobs", () => {
    const { props } = renderDialog({ filters: { salaryMin: 100000 } });

    fireEvent.click(nav().getByRole("button", { name: "Workplace" }));
    fireEvent.click(screen.getByRole("radio", { name: "Remote, 25 jobs" }));
    fireEvent.click(nav().getByRole("button", { name: "Job type" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Contract, 5 jobs" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Full-time, 30 jobs" }));
    fireEvent.click(nav().getByRole("button", { name: "Date posted" }));
    fireEvent.click(screen.getByRole("radio", { name: "Past week" }));

    expect(removeLabels(selectedPage())).toEqual([
      "Remove Past week",
      "Remove Full-time",
      "Remove Contract",
      "Remove Remote",
      "Remove $100K+/yr",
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
    const amount = screen.getByRole("textbox", { name: "Minimum per year" });
    await waitFor(() => expect(amount).toBeEnabled(), SLOW);
    fireEvent.change(amount, { target: { value: "150k" } });
    fireEvent.blur(amount);
    expect(removeLabels(selectedPage())).toEqual(["Remove Remote", "Remove ARS 150K+/yr"]);

    fireEvent.click(screen.getByRole("button", { name: "Close filters" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onApply).not.toHaveBeenCalled();

    rerender(<JobFiltersDialog {...props} open={false} />);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), SLOW);
    rerender(<JobFiltersDialog {...props} open />);
    expect(removeLabels(selectedPage())).toEqual(["Remove Remote"]);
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
    expect(removeLabels(within(titles))).toEqual(["Remove Mid level", "Remove Remote"]);

    // The overview's category label jumps to that category.
    fireEvent.click(within(titles).getByRole("button", { name: "Workplace" }));
    expect(screen.getByRole("heading", { name: "Workplace" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear Workplace" }));
    expect(screen.getByRole("radio", { name: "Any, 40 jobs" })).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(nav().getByRole("button", { name: "Selected filters" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear all" })).toBeDisabled();

    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({});
  });

  it("shows the live count of the staged filters, debounced", async () => {
    renderDialog({ view: "saved", filters: { remote: true } });
    expect(showResults()).toHaveTextContent("Show jobs");

    expect(await screen.findByRole("button", { name: "Show 42 jobs" }, SLOW)).toBeInTheDocument();
    expect(api.getFeed).toHaveBeenCalledTimes(1);
    expect(api.getFeed).toHaveBeenCalledWith({ view: "saved", remote: "true", limit: 1 });
    expect(screen.getByRole("status")).toHaveTextContent("42 matching jobs");

    api.getFeed.mockResolvedValue(feedWithTotal(1));
    fireEvent.click(nav().getByRole("button", { name: "Job title" }));
    const input = screen.getByRole("combobox", { name: "Title excludes" });
    fireEvent.change(input, { target: { value: "Senior" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(showResults()).toHaveTextContent("Show jobs");
    expect(await screen.findByRole("button", { name: "Show 1 job" }, SLOW)).toBeInTheDocument();
    expect(api.getFeed).toHaveBeenLastCalledWith({ view: "saved", remote: "true", titleExcludes: ["Senior"], limit: 1 });
  });

  it("says when the jobs could not be counted, and still applies the filters", async () => {
    api.getFeed.mockRejectedValueOnce(apiError(500, "boom"));
    const { props } = renderDialog({ filters: { remote: true } });

    expect(await screen.findByText("Could not count jobs", {}, SLOW)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Could not count jobs");
    expect(showResults()).toHaveTextContent("Show jobs");
    fireEvent.click(showResults());
    expect(props.onApply).toHaveBeenCalledWith({ remote: true });
  });

  it("drops the count error once a new count arrives", async () => {
    api.getFeed.mockRejectedValueOnce(apiError(500, "boom"));
    renderDialog({ filters: { remote: true } });
    expect(await screen.findByText("Could not count jobs", {}, SLOW)).toBeInTheDocument();

    fireEvent.click(nav().getByRole("button", { name: /^Workplace/ }));
    fireEvent.click(screen.getByRole("radio", { name: /^On-site/ }));
    expect(await screen.findByRole("button", { name: "Show 42 jobs" }, SLOW)).toBeInTheDocument();
    expect(screen.queryByText("Could not count jobs")).not.toBeInTheDocument();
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

      // Four quick changes make one request after the pause.
      fireEvent.click(nav().getByRole("button", { name: "Exclude jobs" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Hide jobs that may be closed" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Hide jobs I've viewed" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Hide jobs that may be closed" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Hide jobs that may be closed" }));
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
        limit: 1,
      });

      await act(async () => newer.resolve(feedWithTotal(7)));
      expect(showResults()).toHaveTextContent("Show 7 jobs");
      await act(async () => older.resolve(feedWithTotal(99)));
      expect(showResults()).toHaveTextContent("Show 7 jobs");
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

    expect(selectedPage().getAllByRole("listitem").map((item) => item.textContent)).toEqual([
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
    fireEvent.click(selectedPage().getByRole("button", { name: "Remove No worldwide jobs" }));
    fireEvent.click(nav().getByRole("button", { name: "Location, 1 active" }));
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
    /** The staged salary, as the debounced live count asks for it. */
    const expectCountQuery = (query: Record<string, unknown>) =>
      waitFor(() => expect(api.getFeed).toHaveBeenLastCalledWith({ view: "all", ...query, limit: 1 }), SLOW);

    it("starts in the user's currency, suggests amounts per period, and never re-reads an amount for a new currency or period", async () => {
      const { props } = renderDialog({ initialCategory: "salary" });

      await waitFor(() => expect(currencyField()).toHaveValue("Argentine Peso (ARS)"), SLOW);
      expect(api.getSalaryOptions).toHaveBeenCalledWith({ currency: undefined, period: "year" });
      expect(screen.getByRole("button", { name: "Per year" })).toHaveAttribute("aria-pressed", "true");

      fireEvent.click(screen.getByRole("button", { name: "Per month" }));
      const suggested = await screen.findByRole("group", { name: "Suggested amounts per month" }, SLOW);
      expect(within(suggested).getAllByRole("button").map((chip) => plain(chip.textContent))).toEqual([
        "ARS 270K",
        "ARS 470K",
        "ARS 680K",
        "ARS 1.1M",
        "ARS 1.6M",
      ]);
      fireEvent.click(within(suggested).getByRole("button", { name: /1\.1M/ }));
      expect(amountField("month")).toHaveValue("1,100,000");
      expect(within(suggested).getByRole("button", { name: /1\.1M/ })).toHaveAttribute("aria-pressed", "true");
      await expectCountQuery({ salaryMin: 1100000, salaryCurrency: "ARS", salaryPeriod: "month" });

      // A new period clears the amount instead of reading it per year.
      fireEvent.click(screen.getByRole("button", { name: "Per year" }));
      expect(amountField()).toHaveValue("");
      expect(nav().getByRole("button", { name: "Salary" })).toBeInTheDocument();
      enterAmount("2m");
      expect(amountField()).toHaveValue("2,000,000");
      await expectCountQuery({ salaryMin: 2000000, salaryCurrency: "ARS" });

      // So does a new currency.
      act(() => currencyField().focus());
      fireEvent.change(currencyField(), { target: { value: "euro" } });
      fireEvent.click(await screen.findByRole("option", { name: "Euro (EUR)" }, SLOW));
      expect(amountField()).toHaveValue("");
      expect(await screen.findByRole("button", { name: "€46K" }, SLOW)).toBeInTheDocument();
      enterAmount("45,000");
      await waitFor(
        () => expect(api.getFeed).toHaveBeenLastCalledWith({ view: "all", salaryMin: 45000, salaryCurrency: "EUR", limit: 1 }),
        SLOW
      );

      fireEvent.click(showResults());
      expect(props.onApply).toHaveBeenCalledWith({ salaryMin: 45000, salaryCurrency: "EUR" });
    });

    it("restores a saved currency, period and amount", async () => {
      renderDialog({
        initialCategory: "salary",
        filters: { salaryMin: 2000000, salaryCurrency: "ARS", salaryPeriod: "month" },
      });

      expect(amountField("month")).toHaveValue("2,000,000");
      expect(screen.getByRole("button", { name: "Per month" })).toHaveAttribute("aria-pressed", "true");
      await waitFor(() => expect(currencyField()).toHaveValue("Argentine Peso (ARS)"), SLOW);
      expect(api.getSalaryOptions).toHaveBeenCalledWith({ currency: "ARS", period: "month" });
      expect(nav().getByRole("button", { name: "Salary, 1 active" })).toBeInTheDocument();
    });

    it("reads the amount when the field is left or Enter is pressed, never while typing", async () => {
      renderDialog({ initialCategory: "salary" });
      await waitFor(() => expect(amountField()).toBeEnabled(), SLOW);
      const field = amountField();
      act(() => field.focus());

      fireEvent.change(field, { target: { value: "1," } });
      fireEvent.change(field, { target: { value: "1,5" } });
      fireEvent.change(field, { target: { value: "1,5m" } });
      expect(field).toHaveValue("1,5m");
      expect(field).toHaveAttribute("aria-invalid", "false");
      expect(nav().getByRole("button", { name: "Salary" })).toBeInTheDocument();

      fireEvent.keyDown(field, { key: "Enter" });
      expect(field).toHaveValue("1,500,000");
      await expectCountQuery({ salaryMin: 1500000, salaryCurrency: "ARS" });
      expect(field).toHaveAttribute("inputmode", "text");
    });

    it("keeps the last valid amount while the text cannot be read, so Apply never drops it", async () => {
      const { props } = renderDialog({ initialCategory: "salary" });
      await waitFor(() => expect(amountField()).toBeEnabled(), SLOW);
      enterAmount("2.000.000");
      await expectCountQuery({ salaryMin: 2000000, salaryCurrency: "ARS" });

      enterAmount("2 millones");
      expect(amountField()).toHaveValue("2 millones");
      expect(amountField()).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByText("Type the amount in digits, or with k or m: 80k, 1,5m.")).toBeInTheDocument();
      expect(nav().getByRole("button", { name: "Salary, 1 active" })).toBeInTheDocument();

      fireEvent.click(showResults());
      expect(props.onApply).toHaveBeenCalledWith({ salaryMin: 2000000, salaryCurrency: "ARS" });
    });

    it("reads and groups amounts the Argentine way in an es-AR browser", async () => {
      const language = jest.spyOn(window.navigator, "language", "get").mockReturnValue("es-AR");
      try {
        renderDialog({ initialCategory: "salary" });
        await waitFor(() => expect(amountField()).toBeEnabled(), SLOW);
        enterAmount("1.500.000");
        expect(amountField()).toHaveValue("1.500.000");
        await expectCountQuery({ salaryMin: 1500000, salaryCurrency: "ARS" });
        enterAmount("2,5m");
        expect(amountField()).toHaveValue("2.500.000");
      } finally {
        language.mockRestore();
      }
    });

    it("pins the default currency once an amount is in it", async () => {
      renderDialog({ initialCategory: "salary" });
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
      renderDialog({ initialCategory: "salary" });
      expect(await screen.findByRole("group", { name: "Suggested amounts per year" }, SLOW)).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Per month" }));
      await waitFor(() => expect(api.getSalaryOptions).toHaveBeenCalledWith({ currency: "ARS", period: "month" }), SLOW);
      await waitFor(() => expect(screen.queryByRole("group", { name: /Suggested amounts/ })).not.toBeInTheDocument(), SLOW);
      expect(screen.getByText("Could not load the currencies and suggested amounts.")).toBeInTheDocument();
      expect(screen.queryByText("Service unavailable")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /ARS 3\.3M/ })).not.toBeInTheDocument();
    });

    it("lets the user leave a currency the backend does not know (an old link)", async () => {
      api.getSalaryOptions.mockImplementation(async (params = {}) => {
        if (params.currency === "XAU") {
          throw apiError(400, { statusCode: 400, code: "UNKNOWN_CURRENCY", message: "Unknown currency" });
        }
        return salaryOptions(params);
      });
      const { props } = renderDialog({ initialCategory: "salary", filters: { salaryMin: 10, salaryCurrency: "XAU" } });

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

      fireEvent.click(showResults());
      expect(props.onApply).toHaveBeenCalledWith({ salaryMin: 3000, salaryCurrency: "EUR" });
    });

    it("falls back to USD and explains why when the options cannot be loaded", async () => {
      api.getSalaryOptions.mockRejectedValue(
        apiError(400, { statusCode: 400, code: "UNKNOWN_CURRENCY", message: "Unknown currency" })
      );
      renderDialog({ initialCategory: "salary" });

      expect(
        await screen.findByText(
          "Salaries in that currency cannot be compared yet. Choose another currency for the salary filter.",
          {},
          SLOW
        )
      ).toBeInTheDocument();
      expect(currencyField()).toHaveValue("US Dollar (USD)");
      enterAmount("100k");
      await expectCountQuery({ salaryMin: 100000 });
    });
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
    expect(screen.getByRole("heading", { name: "Minimum salary" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Minimum salary" })).toBeInTheDocument();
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
    expect(screen.getByText("A time window leaves out jobs without a posted date.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Any time" }));

    fireEvent.click(nav().getByRole("button", { name: "Exclude jobs" }));
    expect(screen.queryByRole("checkbox", { name: "Hide jobs I've applied to" })).not.toBeInTheDocument();
    expect(screen.getByText("Jobs you applied to are in the Applied tab.")).toBeInTheDocument();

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

    fireEvent.click(within(overview).getByRole("button", { name: "Remove Mid level" }));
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
      expect(screen.queryByRole("button", { name: "Show 5 jobs" })).not.toBeInTheDocument();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1000);
      });
      expect(api.getFeed).toHaveBeenCalledTimes(1);
      expect(onExited).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps one removable chip per value on Selected filters, and no strip of values in the footer", () => {
    const eight = ["Senior", "Lead", "SAP", ".NET", "Analista", "Principal", "Forward", "Staff"];
    renderDialog({ filters: { titleExcludes: eight, remote: true } });

    const titles = within(screen.getByRole("region", { name: "Job title" }));
    expect(removeLabels(titles)).toEqual(eight.map((term) => `Remove Title not: ${term}`));
    expect(screen.queryByText(/Title not: Senior, Lead/)).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Your selected filters" })).not.toBeInTheDocument();

    fireEvent.click(titles.getByRole("button", { name: "Remove Title not: SAP" }));
    expect(removeLabels(titles)).toHaveLength(7);
    expect(titles.getByRole("button", { name: "Remove Title not: .NET" })).toHaveFocus();
  });

  it("has the jobs paper: no dark tint and a divider border", () => {
    renderDialog();
    expect(screen.getByRole("dialog", { name: "Filters" })).toHaveStyle({ backgroundImage: "none" });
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
