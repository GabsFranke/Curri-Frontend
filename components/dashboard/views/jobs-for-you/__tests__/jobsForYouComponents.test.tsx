import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type {
  AutoScoreOutcome,
  FeedCounts,
  MatchRun,
  SavedJobSearch,
  SearchDraft,
  SearchRun,
  SuggestQueriesResponse,
} from "@/types/jobs.types";
import ActionBar, { cappedTotalLabel } from "../components/ActionBar";
import AutoScoreControl from "../components/AutoScoreControl";
import JobSearchBar, {
  ADD_TOOLTIP,
  DUPLICATE_HELP,
  SEARCH_RUNNING_HELP,
  SEARCH_SHORTCUT_HELP,
  SEARCH_TOOLTIP,
  CLOSE_DESCRIBE_TOOLTIP,
  DESCRIBE_PLACEHOLDER,
  SUGGEST_LABEL,
  SUGGEST_MORE_LABEL,
  SUGGEST_OPEN_TOOLTIP,
  SUGGEST_PROFILE_EMPTY,
  SUGGEST_REQUEST_LABEL,
  UPDATED_AGO_TICK_MS,
} from "../components/JobSearchBar";
import { JobsAccessContext } from "../context/JobsAccessContext";
import LocationButton, { LOCATION_HINT, locationButtonName } from "../components/LocationButton";
import RunProgressBanner, { FREE_SCORES_NOT_USED } from "../components/RunProgressBanner";
import SavedSearchesTab from "../components/SavedSearchesTab";
import ScoreMatchesButton from "../components/ScoreMatchesButton";
import StatusViewTabs, { statusViewTabId } from "../components/StatusViewTabs";
import type { AddQueryResult } from "../hooks/useSearchDraft";

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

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
  locations: [],
  filters: {},
  sort: "found",
  aiQueryKeys: [],
  aiQueryReasons: {},
  updatedAt: null,
  providerRequests: 0,
  ...overrides,
});

const makeSearchRun = (overrides: Partial<SearchRun> = {}): SearchRun => ({
  id: "search-1",
  status: "completed",
  queries: ["React", "TypeScript"],
  locations: ["AR"],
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
  origin: "manual",
  lane: "bulk",
  queuePosition: null,
  estimatedCostCents: null,
  searchRunId: null,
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

describe("JobSearchBar", () => {
  const charge = { free: false, costCents: 12, promptTokens: 100, completionTokens: 20 };
  const NINE = ["React", "Vue", "Angular", "Svelte", "Node.js", "Go", "Rust", "Python", "Java"];

  const renderBar = (overrides: Partial<React.ComponentProps<typeof JobSearchBar>> = {}) => {
    const props: React.ComponentProps<typeof JobSearchBar> = {
      queries: ["React developer", "TypeScript"],
      onAdd: jest.fn(() => "added" as const),
      onRemove: jest.fn(),
      onSuggest: jest.fn(),
      onSearch: jest.fn(),
      isAi: (query) => query === "TypeScript",
      locations: ["AR"],
      onLocationsChange: jest.fn(),
      ...overrides,
    };
    const view = render(<JobSearchBar {...props} />);
    return { props, ...view };
  };

  const input = () => screen.getByRole("textbox", { name: "Search jobs" });
  const typeAndEnter = (text: string) => {
    fireEvent.change(input(), { target: { value: text } });
    fireEvent.keyDown(input(), { key: "Enter" });
  };

  const shiftEnter = (text?: string) => {
    if (text !== undefined) fireEvent.change(input(), { target: { value: text } });
    fireEvent.keyDown(input(), { key: "Enter", shiftKey: true });
  };
  const addButton = () => screen.getByRole("button", { name: "Add" });
  const searchButton = () => screen.getByRole("button", { name: "Search" });
  /** The sparkle in the box: slides in the describe field. */
  const sparkle = () => screen.getByRole("button", { name: "Suggest searches with AI" });
  const describeField = () => screen.getByRole("textbox", { name: "Describe what you are looking for" });
  /** The describe field's Suggest (only reachable once the box slid over). */
  const suggestButton = () => screen.getByRole("button", { name: /^Suggest (more|searches)$/ });
  /** Slides the box to the describe field and presses Suggest. */
  const suggest = () => {
    fireEvent.click(sparkle());
    fireEvent.click(suggestButton());
  };

  it("is one search form: the box with the AI sparkle inside it, then Add and Search as one control", () => {
    renderBar();
    const form = screen.getByRole("search", { name: "Job search" });
    // Room for a comma list of every search: each part is checked when it is added.
    expect(within(form).getByRole("textbox", { name: "Search jobs" })).toHaveAttribute("maxLength", "2020");
    expect(within(form).getByRole("button", { name: "Location: Argentina" })).toHaveTextContent("Argentina");
    const control = within(form).getByRole("group", { name: "Add or search" });
    expect(within(control).getByRole("button", { name: "Add" })).toHaveAttribute("type", "button");
    expect(within(control).getByRole("button", { name: "Search" })).toHaveAttribute("type", "submit");
    expect(within(control).getByRole("button", { name: "Search" })).toHaveClass("MuiButton-contained");
    expect(within(control).getByRole("button", { name: "Add" })).toHaveClass("MuiButton-outlined");
    const ai = within(form).getByRole("button", { name: "Suggest searches with AI" });
    expect(ai).toBeEnabled();
    expect(control).not.toContainElement(ai);
    // The sparkle is an icon inside the box, with the field.
    const box = input().closest("form")?.firstElementChild as HTMLElement;
    expect(box).toContainElement(ai);
    expect(box).not.toContainElement(searchButton());
  });

  it("shows Add and Search as icons with no text; their tooltips say what a click does and its key", async () => {
    renderBar({ queries: ["React"] });
    fireEvent.change(input(), { target: { value: "Vue" } });
    expect(addButton().textContent).toBe("");
    expect(searchButton().textContent).toBe("");

    fireEvent.mouseOver(addButton().parentElement as HTMLElement);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(ADD_TOOLTIP);
    fireEvent.mouseLeave(addButton().parentElement as HTMLElement);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());

    fireEvent.mouseOver(searchButton().parentElement as HTMLElement);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(SEARCH_TOOLTIP);
    expect(ADD_TOOLTIP).toMatch(/\(Enter\)$/);
    expect(SEARCH_TOOLTIP).toMatch(/\(Shift\+Enter\)$/);
  });

  it("colours the AI sparkle as the app's AI actions while it can be pressed, and not while it cannot", () => {
    const { props, rerender } = renderBar();
    // The test theme's primary colour (MUI's default).
    expect(sparkle().querySelector("svg")).toHaveStyle({ color: "#1976d2" });
    rerender(<JobSearchBar {...props} disabled />);
    expect(sparkle().querySelector("svg")).not.toHaveStyle({ color: "#1976d2" });
  });

  it("holds the AI sparkle, then the auto-score toggle, inside the input box after Location; then the describe face; then Add and Search", () => {
    const settings = {
      autoScore: true,
      limitCents: 100,
      minLimitCents: 10,
      maxLimitCents: 500,
      maxJobsPerSearch: 200,
      updatedAt: null,
    };
    renderBar({
      autoScore: <AutoScoreControl settings={settings} onSave={jest.fn(() => Promise.resolve())} />,
      lastSearchedAt: "2026-10-01T00:00:00.000Z",
      saveAction: <button type="button">Save search</button>,
    });
    const form = screen.getByRole("search", { name: "Job search" });
    const box = within(form).getByRole("textbox", { name: "Search jobs" }).closest("form")?.firstElementChild as HTMLElement;
    const toggle = within(box).getByRole("button", { name: "Auto-score" });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    const order = Array.from(form.querySelectorAll<HTMLElement>("input, button")).map(
      (element) => element.getAttribute("aria-label") ?? element.textContent
    );
    expect(order).toEqual([
      "Search jobs",
      "Location: Argentina",
      "Suggest searches with AI",
      "Auto-score",
      "Auto-score options",
      // The describe face, hidden until the sparkle slides it in.
      "Describe what you are looking for",
      "Suggest more",
      "Back to search",
      "Add",
      "Search",
    ]);
    expect(box).toContainElement(sparkle());
    // Nothing about auto-score on the summary line.
    expect(screen.getAllByRole("button", { name: /auto-score/i })).toHaveLength(2);
    expect(screen.getByText(/^Last searched/).parentElement).not.toHaveTextContent(/auto-score/i);
  });

  it("never submits the search from the auto-score toggle or its caret (Enter, Space or their click)", () => {
    const settings = {
      autoScore: true,
      limitCents: 100,
      minLimitCents: 10,
      maxLimitCents: 500,
      maxJobsPerSearch: 200,
      updatedAt: null,
    };
    const { props } = renderBar({
      autoScore: <AutoScoreControl settings={settings} onSave={jest.fn(() => Promise.resolve())} />,
    });
    const form = screen.getByRole("search", { name: "Job search" });
    const submitted = jest.fn((event: Event) => event.preventDefault());
    form.addEventListener("submit", submitted);
    const field = input();
    fireEvent.change(field, { target: { value: "Rust" } });

    for (const name of ["Auto-score", "Auto-score options"]) {
      const button = within(form).getByRole("button", { name });
      expect(button).toHaveAttribute("type", "button");
      button.focus();
      for (const key of ["Enter", " "]) {
        fireEvent.keyDown(button, { key });
        fireEvent.keyUp(button, { key });
      }
      // What a browser does for Enter or Space on a button.
      fireEvent.click(button);
    }
    expect(submitted).not.toHaveBeenCalled();
    expect(props.onSearch).not.toHaveBeenCalled();
    expect(props.onAdd).not.toHaveBeenCalled();
    expect(field).toHaveValue("Rust");
  });

  it("says a failed auto-score toggle in a toast, and clears it when the toast closes", () => {
    const onDismissAutoScoreError = jest.fn();
    renderBar({ autoScoreError: "Could not change auto-score. Please try again.", onDismissAutoScoreError });
    const form = screen.getByRole("search", { name: "Job search" });
    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent(/^Could not change auto-score\. Please try again\.$/);
    expect(form).not.toContainElement(error);
    expect(error).toHaveClass("MuiAlert-filledError");

    fireEvent.click(within(error).getByRole("button", { name: "Close" }));
    expect(onDismissAutoScoreError).toHaveBeenCalledTimes(1);
  });

  it("lists the queries as neutral chips, marks AI ones, and removes a query", () => {
    const { props } = renderBar();
    const list = screen.getByRole("list", { name: "Search queries" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getAllByTitle("Suggested by AI")).toHaveLength(1);
    expect(list.querySelectorAll(".MuiChip-filled")).toHaveLength(0);

    fireEvent.click(screen.getByTitle("Remove React developer"));
    expect(props.onRemove).toHaveBeenCalledWith("React developer");
  });

  it("shows an AI chip's reason in a tooltip that focus reaches, as its accessible description", async () => {
    const reason = "You built React dashboards for three years.";
    renderBar({ reasonOf: (query) => (query === "TypeScript" ? reason : null) });
    const ai = screen.getByText("TypeScript").closest(".MuiChip-root") as HTMLElement;
    expect(ai).toHaveAccessibleDescription(reason);
    // Focusable, so the keyboard reaches the tooltip (jsdom has no :focus-visible, which opens it on focus).
    expect(ai).toHaveAttribute("tabindex", "0");
    fireEvent.mouseOver(ai);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(reason);
    // A chip without a reason stays as it was.
    expect(screen.getByText("React developer").closest(".MuiChip-root")).not.toHaveAccessibleDescription();
  });

  it("never shows a reason on a chip the AI did not suggest", () => {
    renderBar({ reasonOf: () => "A stale reason." });
    expect(screen.getByText("React developer").closest(".MuiChip-root")).not.toHaveAccessibleDescription();
    expect(screen.getByText("TypeScript").closest(".MuiChip-root")).toHaveAccessibleDescription("A stale reason.");
  });

  it("moves focus to the next chip after a removal, else the previous one, else the field", () => {
    const { props, rerender } = renderBar({ queries: ["React", "Vue"] });
    const rerenderWith = (queries: string[]) => rerender(<JobSearchBar {...props} queries={queries} />);
    const chipOf = (query: string) => screen.getByText(query).closest(".MuiChip-root");

    fireEvent.click(screen.getByTitle("Remove React"));
    rerenderWith(["Vue"]);
    expect(chipOf("Vue")).toHaveFocus();

    fireEvent.click(screen.getByTitle("Remove Vue"));
    rerenderWith([]);
    expect(input()).toHaveFocus();
  });

  it("adds every comma-separated part on Enter, and never searches", () => {
    const { props } = renderBar();
    typeAndEnter(" Go developer, Rust ,, Node.js ");

    expect((props.onAdd as jest.Mock).mock.calls.map(([query]) => query)).toEqual(["Go developer", "Rust", "Node.js"]);
    expect(props.onSearch).not.toHaveBeenCalled();
    expect(input()).toHaveValue("");
  });

  it("adds with the Add half too, which never searches", () => {
    const { props } = renderBar();
    fireEvent.change(input(), { target: { value: "Go developer, Rust" } });
    fireEvent.click(addButton());

    expect((props.onAdd as jest.Mock).mock.calls.map(([query]) => query)).toEqual(["Go developer", "Rust"]);
    expect(props.onSearch).not.toHaveBeenCalled();
    expect(input()).toHaveValue("");
  });

  it("searches with Shift+Enter, as the Search half does: adds what was typed, then runs the search", () => {
    const { props } = renderBar();
    shiftEnter("Go developer, Rust");

    expect((props.onAdd as jest.Mock).mock.calls.map(([query]) => query)).toEqual(["Go developer", "Rust"]);
    expect(props.onSearch).toHaveBeenCalledTimes(1);
    expect(input()).toHaveValue("");

    // With an empty field it runs the chips.
    shiftEnter();
    expect(props.onSearch).toHaveBeenCalledTimes(2);
  });

  it("names the Search half's shortcut, for screen readers and in its tooltip", async () => {
    renderBar();
    expect(searchButton()).toHaveAttribute("aria-keyshortcuts", "Shift+Enter");
    fireEvent.mouseOver(searchButton().parentElement as HTMLElement);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(SEARCH_TOOLTIP);
    expect(SEARCH_TOOLTIP).toBe("Search for jobs with all your searches (Shift+Enter)");
  });

  it("disables Add with an empty field or a full list, and says why", async () => {
    const { rerender, props } = renderBar();
    expect(addButton()).toBeDisabled();
    expect(addButton()).toHaveAccessibleDescription("Type a job title or skill first");
    fireEvent.change(input(), { target: { value: "Go" } });
    expect(addButton()).toBeEnabled();
    expect(addButton()).not.toHaveAccessibleDescription();

    rerender(<JobSearchBar {...props} queries={[...NINE, "Kotlin"]} />);
    expect(addButton()).toBeDisabled();
    expect(addButton()).toHaveAccessibleDescription("You can use up to 10 searches.");
    fireEvent.mouseOver(addButton().parentElement as HTMLElement);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^You can use up to 10 searches\.$/);
  });

  it("takes a comma list longer than one search and checks each part, not a cut of the text", () => {
    const longOk = "React ".repeat(30).trim();
    const tooLong = "x".repeat(201);
    const onAdd = jest.fn((query: string): AddQueryResult => (query.length > 200 ? "too-long" : "added"));
    const { props } = renderBar({ onAdd });
    typeAndEnter(`${longOk}, ${longOk}, ${tooLong}`);

    expect(onAdd.mock.calls.map(([query]) => query)).toEqual([longOk, longOk, tooLong]);
    expect(screen.getByText("Keep it under 200 characters.")).toBeInTheDocument();
    expect(input()).toHaveValue(tooLong);
    expect(props.onSearch).not.toHaveBeenCalled();
  });

  it("ignores an Enter or a Shift+Enter that ends an IME composition", () => {
    const { props } = renderBar();
    fireEvent.change(input(), { target: { value: "日本語" } });
    fireEvent.keyDown(input(), { key: "Enter", isComposing: true });
    fireEvent.keyDown(input(), { key: "Enter", keyCode: 229 });
    fireEvent.keyDown(input(), { key: "Enter", shiftKey: true, isComposing: true });
    fireEvent.keyDown(input(), { key: "Enter", shiftKey: true, keyCode: 229 });
    expect(props.onAdd).not.toHaveBeenCalled();
    expect(props.onSearch).not.toHaveBeenCalled();
    expect(input()).toHaveValue("日本語");

    fireEvent.keyDown(input(), { key: "Enter" });
    expect(props.onAdd).toHaveBeenCalledWith("日本語");
    expect(props.onSearch).not.toHaveBeenCalled();
  });

  it("adds on Enter with no note, and Search adds and runs", () => {
    const { props } = renderBar();
    typeAndEnter("Go developer, Rust");

    expect((props.onAdd as jest.Mock).mock.calls.map(([query]) => query)).toEqual(["Go developer", "Rust"]);
    expect(props.onSearch).not.toHaveBeenCalled();
    expect(input()).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.change(input(), { target: { value: "Kotlin" } });
    fireEvent.click(searchButton());
    expect(props.onAdd).toHaveBeenLastCalledWith("Kotlin");
    expect(props.onSearch).toHaveBeenCalledTimes(1);
  });

  it("answers an Enter in an empty field: Search, or Shift+Enter, runs the searches", () => {
    const { props } = renderBar();
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(screen.getByRole("alert")).toHaveTextContent(SEARCH_SHORTCUT_HELP);
    expect(props.onAdd).not.toHaveBeenCalled();
    expect(props.onSearch).not.toHaveBeenCalled();
  });

  it("shows no summary when the searches could not be loaded", () => {
    renderBar({ queries: [], locations: [], disabled: true, loading: false });
    expect(screen.queryByText("Choose a location to search")).not.toBeInTheDocument();
    expect(screen.queryByText("Type a job title or skill to start")).not.toBeInTheDocument();
    expect(screen.queryByText("Loading your searches...")).not.toBeInTheDocument();
  });

  it("says a search typed twice is in the list already on Add, and searches it again on Search, without an error", () => {
    const { props } = renderBar({ onAdd: jest.fn(() => "duplicate" as const) });
    typeAndEnter("react developer");
    expect(props.onAdd).toHaveBeenCalledWith("react developer");
    expect(props.onSearch).not.toHaveBeenCalled();
    expect(input()).toHaveValue("");
    expect(screen.getByText(DUPLICATE_HELP)).toBeInTheDocument();

    fireEvent.change(input(), { target: { value: "react developer" } });
    fireEvent.click(searchButton());
    expect(props.onSearch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DUPLICATE_HELP)).not.toBeInTheDocument();
    expect(input()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("keeps a rejected part and the rest in the field, says why, and does not search", () => {
    const onAdd = jest.fn().mockReturnValueOnce("added").mockReturnValueOnce("too-short");
    const { props } = renderBar({ onAdd });
    shiftEnter("Go developer, x, Rust");

    expect(onAdd).toHaveBeenCalledTimes(2);
    expect(input()).toHaveValue("x, Rust");
    expect(input()).toHaveAccessibleDescription("Use at least 2 characters.");
    expect(input()).toHaveAttribute("aria-invalid", "true");
    expect(props.onSearch).not.toHaveBeenCalled();

    // Typing clears the reason.
    fireEvent.change(input(), { target: { value: "Rust" } });
    expect(screen.queryByText("Use at least 2 characters.")).not.toBeInTheDocument();
  });

  it.each<[AddQueryResult, string]>([
    ["too-long", "Keep it under 200 characters."],
    ["limit", "You can use up to 10 searches."],
    ["not-ready", "Your searches are still loading. Try again in a moment."],
  ])("explains %s and does not search", (result, message) => {
    const { props } = renderBar({ onAdd: jest.fn(() => result) });
    shiftEnter("Kotlin");
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(props.onSearch).not.toHaveBeenCalled();
  });

  it("only adds on Enter without a Location; Shift+Enter adds, opens the Location popover and does not search", async () => {
    const { props } = renderBar({ locations: [] });
    expect(screen.getByText("Choose a location to search")).toBeInTheDocument();
    typeAndEnter("Go developer");
    expect(props.onAdd).toHaveBeenCalledWith("Go developer");
    expect(screen.queryByRole("dialog", { name: "Location" })).not.toBeInTheDocument();

    shiftEnter("Rust");
    expect(props.onAdd).toHaveBeenLastCalledWith("Rust");
    expect(props.onSearch).not.toHaveBeenCalled();
    const popover = await screen.findByRole("dialog", { name: "Location" });
    expect(within(popover).getByRole("combobox", { name: "Location" })).toBeInTheDocument();
    expect(
      within(popover).getByText("We look for jobs in these countries and for remote jobs open to them.")
    ).toBeInTheDocument();
  });

  it("only adds what was typed while a search runs, and says to search again when it finishes", () => {
    const { props, rerender } = renderBar({ searching: true });
    expect(screen.getByRole("button", { name: "Searching..." })).toBeDisabled();
    typeAndEnter("Go developer");

    expect(props.onAdd).toHaveBeenCalledWith("Go developer");
    expect(props.onSearch).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(SEARCH_RUNNING_HELP);

    // Shift+Enter too: the search running takes no new one.
    shiftEnter("Rust");
    expect(props.onAdd).toHaveBeenLastCalledWith("Rust");
    expect(props.onSearch).not.toHaveBeenCalled();
    expect(screen.getByText(SEARCH_RUNNING_HELP)).toBeInTheDocument();

    rerender(<JobSearchBar {...props} searching={false} />);
    expect(screen.queryByText(SEARCH_RUNNING_HELP)).not.toBeInTheDocument();
  });

  it("runs the chips with an empty field, and explains a disabled Search", async () => {
    const { props } = renderBar();
    fireEvent.click(searchButton());
    expect(props.onSearch).toHaveBeenCalledTimes(1);
    expect(props.onAdd).not.toHaveBeenCalled();
    cleanup();

    renderBar({ queries: [] });
    const search = searchButton();
    expect(search).toBeDisabled();
    expect(search).toHaveAccessibleDescription("Type a job title or skill first");
    expect(screen.getByText("Type a job title or skill to start")).toBeInTheDocument();
    fireEvent.change(input(), { target: { value: "Go" } });
    expect(search).toBeEnabled();
    cleanup();

    renderBar({ locations: [] });
    const noLocation = searchButton();
    expect(noLocation).toBeDisabled();
    expect(noLocation).toHaveAccessibleDescription(LOCATION_HINT);
    fireEvent.mouseOver(noLocation.parentElement as HTMLElement);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(LOCATION_HINT);
  });

  it("waits for the draft before any hint", () => {
    renderBar({ locations: [], loading: true, disabled: true });
    expect(searchButton()).not.toHaveAccessibleDescription();
    expect(addButton()).not.toHaveAccessibleDescription();
    expect(screen.queryByText("Choose a location to search")).not.toBeInTheDocument();
    expect(screen.getByText("Loading your searches...")).toBeInTheDocument();
  });

  it.each([
    [["AR"], "1 search for jobs in or open to Argentina", ["React"]],
    [["AR", "BR"], "2 searches for jobs in or open to Argentina or Brazil", ["React", "Vue"]],
    [["AR", "BR", "CL"], "3 searches for jobs in or open to Argentina, Brazil or Chile", ["React", "Vue", "Go"]],
  ])("sums up the search for %p", (locations, summary, queries) => {
    renderBar({ locations, queries });
    expect(screen.getByText(summary)).toBeInTheDocument();
  });

  it("shows the first 5 chips, the rest behind +N more, and 9 of 10 from 8 searches", () => {
    renderBar({ queries: NINE });
    const list = () => screen.getByRole("list", { name: "Search queries" });
    expect(within(list()).getAllByTitle(/^Remove /)).toHaveLength(5);
    expect(within(list()).getByText("9 of 10")).toBeInTheDocument();

    fireEvent.click(within(list()).getByRole("button", { name: "+4 more" }));
    expect(within(list()).getByText("Java")).toBeInTheDocument();
    expect(within(list()).queryByRole("button", { name: "+4 more" })).not.toBeInTheDocument();

    fireEvent.click(within(list()).getByRole("button", { name: "Show less" }));
    expect(within(list()).queryByText("Java")).not.toBeInTheDocument();
    cleanup();

    renderBar({ queries: NINE.slice(0, 7) });
    expect(screen.getByRole("button", { name: "+2 more" })).toBeInTheDocument();
    expect(screen.queryByText(/of 10$/)).not.toBeInTheDocument();
  });

  it("keeps focus on the one toggle that shows more and fewer searches", () => {
    renderBar({ queries: NINE });
    const toggle = screen.getByRole("button", { name: "+4 more" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    toggle.focus();

    fireEvent.click(toggle);
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAccessibleName("Show less");
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAccessibleName("+4 more");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("says when the inbox was last searched, refreshed every minute, next to the save action", () => {
    jest.useFakeTimers({ now: new Date("2026-10-08T10:00:00.000Z") });
    try {
      const { unmount } = render(
        <JobSearchBar
          queries={["React"]}
          onAdd={jest.fn()}
          onRemove={jest.fn()}
          onSuggest={jest.fn()}
          onSearch={jest.fn()}
          locations={["AR"]}
          onLocationsChange={jest.fn()}
          lastSearchedAt="2026-10-08T09:59:30.000Z"
          saveAction={<button type="button">Save search</button>}
        />
      );
      expect(screen.getByText("Last searched just now")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Save search" })).toBeInTheDocument();

      act(() => {
        jest.advanceTimersByTime(UPDATED_AGO_TICK_MS);
      });
      expect(screen.getByText("Last searched 1 minute ago")).toBeInTheDocument();
      unmount();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it("omits Last searched without a completed run", () => {
    renderBar({ lastSearchedAt: null });
    expect(screen.queryByText(/Last searched/)).not.toBeInTheDocument();
  });

  it("shows Suggest as an icon with no text, named Suggest searches before any search and Suggest more after; its tooltip says what it does and that it uses AI credits", async () => {
    const { props, rerender } = renderBar({ queries: [] });
    fireEvent.click(sparkle());
    expect(suggestButton()).toHaveAccessibleName("Suggest searches");
    expect(suggestButton().textContent).toBe("");
    expect(suggestButton()).toHaveClass("MuiIconButton-root");
    expect(suggestButton()).toHaveAccessibleDescription(SUGGEST_LABEL);
    fireEvent.mouseOver(suggestButton().parentElement as HTMLElement);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(SUGGEST_LABEL);

    rerender(<JobSearchBar {...props} queries={["React"]} />);
    expect(suggestButton()).toHaveAccessibleName("Suggest more");
    expect(suggestButton().textContent).toBe("");
    expect(suggestButton()).toHaveAccessibleDescription(SUGGEST_MORE_LABEL);
    await waitFor(() => expect(screen.getByRole("tooltip")).toHaveTextContent(SUGGEST_MORE_LABEL));
    expect(SUGGEST_LABEL).toMatch(/uses AI credits/);
    expect(SUGGEST_MORE_LABEL).toMatch(/uses AI credits/);
    expect(SUGGEST_REQUEST_LABEL).toMatch(/uses AI credits/);
  });

  it("shows a spinner on Suggest more while it runs, and waits; the sparkle too once the box slid back", () => {
    const { props, rerender } = renderBar();
    fireEvent.click(sparkle());
    rerender(<JobSearchBar {...props} suggesting />);
    expect(suggestButton()).toBeDisabled();
    expect(within(suggestButton()).getByRole("progressbar", { name: "Getting suggestions" })).toBeInTheDocument();

    fireEvent.keyDown(describeField(), { key: "Escape" });
    expect(sparkle()).toBeDisabled();
    expect(within(sparkle()).getByRole("progressbar", { name: "Getting suggestions" })).toBeInTheDocument();
  });

  it("reports suggestions and their cost in the snackbar", async () => {
    const response: SuggestQueriesResponse = {
      suggestions: ["Staff engineer", "Tech lead"],
      charge,
      draft: makeDraft({ queries: ["React developer", "TypeScript", "Staff engineer", "Tech lead"] }),
    };
    renderBar({ onSuggest: jest.fn().mockResolvedValue(response) });
    suggest();
    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Added 2 suggestions (charged $0.12)", "success"));
  });

  it("says when there was nothing new to suggest, and that it cost nothing", async () => {
    const none = { free: false, costCents: 0, promptTokens: 0, completionTokens: 0 };
    renderBar({ onSuggest: jest.fn().mockResolvedValue({ suggestions: [], charge: none, draft: makeDraft() }) });
    suggest();
    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("No new suggestions this time (no charge)", "info"));
  });

  it("never reports a charge of $0.00", async () => {
    const none = { free: false, costCents: 0, promptTokens: 0, completionTokens: 0 };
    renderBar({
      onSuggest: jest.fn().mockResolvedValue({ suggestions: ["Staff engineer"], charge: none, draft: makeDraft() }),
    });
    suggest();
    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Added 1 suggestion (no charge)", "success"));
    expect(mockShowSnackbar).not.toHaveBeenCalledWith(expect.stringContaining("$0.00"), expect.anything());
  });

  it.each<[string, unknown, string]>([
    [
      "the AI model failed (503)",
      apiError(503, { statusCode: 503, message: "Query suggestions are temporarily unavailable. Try again later." }),
      "Query suggestions are temporarily unavailable. Try again later.",
    ],
    [
      "the server could not be reached",
      Object.assign(new Error("Network Error: No response received"), { statusCode: 503 }),
      "Could not reach Curri. Check your connection and try again.",
    ],
    [
      "the server failed (500)",
      apiError(500, "Invalid prisma.jobsUserSettings.update() invocation"),
      "Could not get suggestions. Please try again.",
    ],
  ])("explains a failed suggestion when %s, never with the server's text", async (_label, error, message) => {
    renderBar({ onSuggest: jest.fn().mockRejectedValue(error) });
    suggest();
    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith(message, "error"));
  });

  it("handles a 402 from suggestions with an add balance link in a toast, until it is closed", async () => {
    renderBar({ onSuggest: jest.fn().mockRejectedValue(insufficientFunds()) });
    suggest();
    expect(await screen.findByText("Insufficient balance")).toBeInTheDocument();
    expect(screen.getByText("Required $1.50, available $0.50, short by $1.00.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Insufficient balance")).not.toBeInTheDocument();
  });

  it.each([
    ["scoring runs (details.runId)", { runId: "match-9" }, "Wait for scoring to finish, then try again."],
    [
      "another suggestion runs (no details.runId)",
      undefined,
      "Suggestions are already being generated. Try again in a moment.",
    ],
  ])("asks to wait while %s (409 MATCH_IN_PROGRESS from suggestions)", async (_label, details, message) => {
    renderBar({
      onSuggest: jest.fn().mockRejectedValue(
        apiError(409, { statusCode: 409, code: "MATCH_IN_PROGRESS", message: "Match in progress", details })
      ),
    });
    suggest();
    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith(message, "error"));
  });

  it("disables the AI sparkle at 10 searches and says why", async () => {
    renderBar({ queries: [...NINE, "Kotlin"] });
    const ai = sparkle();
    expect(ai).toBeDisabled();
    expect(ai).toHaveAccessibleDescription("You can use up to 10 searches.");
    fireEvent.mouseOver(ai.parentElement as HTMLElement);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^You can use up to 10 searches\.$/);
  });

  it("disables Suggest once the suggestions fill the list, and says why", () => {
    const { props, rerender } = renderBar({ queries: NINE });
    fireEvent.click(sparkle());
    rerender(<JobSearchBar {...props} queries={[...NINE, "Kotlin"]} />);
    expect(suggestButton()).toBeDisabled();
    expect(suggestButton()).toHaveAccessibleDescription("You can use up to 10 searches.");
  });

  describe("describe what you are looking for", () => {
    it("slides the box from the search field to the describe field and back, with focus", async () => {
      renderBar();
      expect(screen.queryByRole("textbox", { name: "Describe what you are looking for" })).not.toBeInTheDocument();
      fireEvent.mouseOver(sparkle().parentElement as HTMLElement);
      expect(await screen.findByRole("tooltip")).toHaveTextContent(SUGGEST_OPEN_TOOLTIP);
      fireEvent.mouseLeave(sparkle().parentElement as HTMLElement);

      fireEvent.click(sparkle());
      expect(describeField()).toHaveFocus();
      expect(describeField()).toHaveAttribute("placeholder", DESCRIBE_PLACEHOLDER);
      expect(describeField()).toHaveAttribute("maxLength", "300");
      // The search face is out of reach while the describe face shows; Add and Search stay.
      expect(screen.queryByRole("textbox", { name: "Search jobs" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Suggest searches with AI" })).not.toBeInTheDocument();
      expect(addButton()).toBeInTheDocument();
      expect(searchButton()).toBeInTheDocument();

      fireEvent.keyDown(describeField(), { key: "Escape" });
      expect(input()).toHaveFocus();
      expect(screen.queryByRole("textbox", { name: "Describe what you are looking for" })).not.toBeInTheDocument();

      fireEvent.click(sparkle());
      const back = screen.getByRole("button", { name: "Back to search" });
      expect(back).toHaveAccessibleDescription(CLOSE_DESCRIBE_TOOLTIP);
      fireEvent.click(back);
      expect(input()).toHaveFocus();
    });

    it("suggests for what was described with Enter or Suggest, trimmed, and keeps the text for another round", async () => {
      const onSuggest = jest.fn().mockResolvedValue({ suggestions: ["Data analyst"], charge, draft: makeDraft() });
      const { props } = renderBar({ onSuggest });
      fireEvent.click(sparkle());
      fireEvent.change(describeField(), { target: { value: "  remote fintech roles " } });
      expect(suggestButton()).toHaveAccessibleDescription(SUGGEST_REQUEST_LABEL);

      fireEvent.keyDown(describeField(), { key: "Enter" });
      await waitFor(() => expect(onSuggest).toHaveBeenCalledWith("remote fintech roles"));
      await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Added 1 suggestion (charged $0.12)", "success"));
      expect(describeField()).toHaveValue("  remote fintech roles ");

      fireEvent.click(suggestButton());
      await waitFor(() => expect(onSuggest).toHaveBeenCalledTimes(2));
      expect(onSuggest).toHaveBeenLastCalledWith("remote fintech roles");
      // Enter there never adds or searches.
      expect(props.onAdd).not.toHaveBeenCalled();
      expect(props.onSearch).not.toHaveBeenCalled();
    });

    it("suggests from the profile alone when nothing was described", async () => {
      const onSuggest = jest.fn().mockResolvedValue({ suggestions: [], charge, draft: makeDraft() });
      renderBar({ onSuggest });
      fireEvent.click(sparkle());
      fireEvent.change(describeField(), { target: { value: "   " } });
      expect(suggestButton()).toHaveAccessibleDescription(SUGGEST_MORE_LABEL);

      fireEvent.keyDown(describeField(), { key: "Enter" });
      await waitFor(() => expect(onSuggest).toHaveBeenCalledWith(""));
    });

    it("slides back on Esc from Suggest or Back too, and keeps focus in the field after a click on Suggest", async () => {
      const onSuggest = jest.fn().mockResolvedValue({ suggestions: [], charge, draft: makeDraft() });
      renderBar({ onSuggest });
      fireEvent.click(sparkle());
      fireEvent.keyDown(screen.getByRole("button", { name: "Back to search" }), { key: "Escape" });
      expect(input()).toHaveFocus();

      fireEvent.click(sparkle());
      fireEvent.click(suggestButton());
      expect(describeField()).toHaveFocus();
      await waitFor(() => expect(onSuggest).toHaveBeenCalledTimes(1));
      fireEvent.keyDown(suggestButton(), { key: "Escape" });
      expect(input()).toHaveFocus();
    });

    it("moves focus to the describe field when the last search is removed while it shows", () => {
      const { props, rerender } = renderBar({ queries: ["React developer"] });
      fireEvent.click(sparkle());
      fireEvent.click(screen.getByTitle("Remove React developer"));
      expect(props.onRemove).toHaveBeenCalledWith("React developer");
      rerender(<JobSearchBar {...props} queries={[]} />);
      expect(describeField()).toHaveFocus();
    });

    it("does nothing on an Enter that ends an IME composition", () => {
      const onSuggest = jest.fn();
      renderBar({ onSuggest });
      fireEvent.click(sparkle());
      fireEvent.change(describeField(), { target: { value: "データ" } });
      fireEvent.keyDown(describeField(), { key: "Enter", isComposing: true });
      fireEvent.keyDown(describeField(), { key: "Enter", keyCode: 229 });
      expect(onSuggest).not.toHaveBeenCalled();
    });

    it("asks to describe the search or fill the profile when there is nothing to suggest from (422 PROFILE_EMPTY)", async () => {
      renderBar({
        onSuggest: jest.fn().mockRejectedValue(
          apiError(422, { statusCode: 422, code: "PROFILE_EMPTY", message: "Add your profile first" })
        ),
      });
      suggest();
      await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith(SUGGEST_PROFILE_EMPTY, "error"));
    });

    it("lets a visitor type, and asks them to sign up to suggest", () => {
      const requestAccess = jest.fn();
      const onSuggest = jest.fn();
      render(
        <JobsAccessContext.Provider value={{ guest: true, signedIn: false, requestAccess }}>
          <JobSearchBar
            queries={["React developer"]}
            onAdd={jest.fn(() => "added" as const)}
            onRemove={jest.fn()}
            onSuggest={onSuggest}
            onSearch={jest.fn()}
            locations={[]}
            onLocationsChange={jest.fn()}
            locationRequired={false}
          />
        </JobsAccessContext.Provider>
      );
      fireEvent.click(sparkle());
      fireEvent.change(describeField(), { target: { value: "remote design roles" } });
      fireEvent.keyDown(describeField(), { key: "Enter" });
      expect(requestAccess).toHaveBeenCalledWith("suggest");

      fireEvent.click(suggestButton());
      expect(requestAccess).toHaveBeenCalledTimes(2);
      expect(onSuggest).not.toHaveBeenCalled();
    });
  });

  describe("Location", () => {
    let languages: jest.SpyInstance;

    /** Types into the focused Location field (an unfocused MUI Autocomplete resets its text). */
    const typeCountry = (text: string) => {
      const field = screen.getByRole("combobox", { name: "Location" });
      fireEvent.focus(field);
      fireEvent.change(field, { target: { value: text } });
    };

    const openLocation = (name: string | RegExp) => {
      fireEvent.click(screen.getByRole("button", { name }));
      return screen.getByRole("dialog", { name: "Location" });
    };

    beforeEach(() => {
      languages = jest.spyOn(window.navigator, "languages", "get").mockReturnValue(["es-AR", "es"]);
    });

    afterEach(() => languages.mockRestore());

    it("names the first country and how many more, with ISO codes for small screens", () => {
      renderBar({ locations: ["AR", "BR"] });
      // The name starts with the visible label (WCAG 2.5.3), then lists every country.
      const button = screen.getByRole("button", { name: "Location: Argentina +1 (Argentina, Brazil)" });
      expect(button).toHaveTextContent("Argentina +1");
      expect(button).toHaveTextContent("AR +1");
      expect(button).toHaveAttribute("aria-haspopup", "dialog");
    });

    it("names the button after what it shows on every screen size", () => {
      expect(locationButtonName(["AR"], false)).toBe("Location: Argentina");
      expect(locationButtonName(["AR", "BR"], false)).toBe("Location: Argentina +1 (Argentina, Brazil)");
      expect(locationButtonName(["AR"], true)).toBe("Location: AR (Argentina)");
      expect(locationButtonName(["AR", "BR"], true)).toBe("Location: AR +1 (Argentina, Brazil)");
    });

    it("uses the ISO code name below sm", () => {
      const originalMatchMedia = window.matchMedia;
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
      try {
        renderBar({ locations: ["AR", "BR"] });
        expect(screen.getByRole("button", { name: "Location: AR +1 (Argentina, Brazil)" })).toBeInTheDocument();
      } finally {
        window.matchMedia = originalMatchMedia;
      }
    });

    it("edits the countries in a popover, by name and without accents", () => {
      const { props } = renderBar({ locations: ["AR", "BR"] });
      const popover = openLocation("Location: Argentina +1 (Argentina, Brazil)");
      expect(within(popover).getByText("Argentina")).toBeInTheDocument();

      fireEvent.click(within(popover).getByTitle("Remove Brazil"));
      expect(props.onLocationsChange).toHaveBeenCalledWith(["AR"]);

      typeCountry("aland");
      expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
        "Åland Islands",
        "New Zealand",
      ]);
      fireEvent.click(screen.getByRole("option", { name: "Åland Islands" }));
      expect(props.onLocationsChange).toHaveBeenLastCalledWith(["AR", "BR", "AX"]);
    });

    it("offers no more countries after 3", () => {
      const { props } = renderBar({ locations: ["AR", "BR", "CL"] });
      openLocation("Location: Argentina +2 (Argentina, Brazil, Chile)");
      typeCountry("uru");
      expect(screen.queryByRole("option")).not.toBeInTheDocument();
      expect(screen.getByText("You can choose up to 3 countries.")).toBeInTheDocument();
      expect(props.onLocationsChange).not.toHaveBeenCalled();
    });

    it("closes with Done and returns focus to the button", async () => {
      renderBar();
      const button = screen.getByRole("button", { name: "Location: Argentina" });
      const popover = openLocation("Location: Argentina");
      fireEvent.click(within(popover).getByRole("button", { name: "Done" }));

      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Location" })).not.toBeInTheDocument());
      expect(button).toHaveFocus();
      expect(button).toHaveAttribute("aria-expanded", "false");
    });

    it("closes with Escape and returns focus to the button", async () => {
      renderBar();
      const button = screen.getByRole("button", { name: "Location: Argentina" });
      const popover = openLocation("Location: Argentina");
      fireEvent.keyDown(popover, { key: "Escape" });

      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Location" })).not.toBeInTheDocument());
      expect(button).toHaveFocus();
    });

    it("asks for a Location in the warning colour and offers the browser's country, never applied by itself", () => {
      const { props } = renderBar({ locations: [] });
      const button = screen.getByRole("button", { name: "Choose location" });
      expect(button).toHaveTextContent("Choose location");
      expect(props.onLocationsChange).not.toHaveBeenCalled();

      const popover = openLocation("Choose location");
      fireEvent.click(within(popover).getByRole("button", { name: "Add Argentina" }));
      expect(props.onLocationsChange).toHaveBeenCalledWith(["AR"]);
    });

    it("keeps an empty Location in the bar to its icon below sm, named and hinted, so the text keeps its room", async () => {
      renderBar({ locations: [] });
      const button = screen.getByRole("button", { name: "Choose location" });
      expect(button).toHaveAttribute("aria-label", "Choose location");
      // The words sit in their own span, shown from sm up.
      expect(within(button).getByText("Choose location").tagName).toBe("SPAN");
      fireEvent.mouseOver(button);
      expect(await screen.findByRole("tooltip")).toHaveTextContent(LOCATION_HINT);
      // Never over its own popover, also when the pointer comes back over the button.
      fireEvent.click(button);
      expect(await screen.findByRole("dialog", { name: "Location" })).toBeInTheDocument();
      // (The open popover hides the page from screen readers, so the tooltip is looked for hidden too.)
      await waitFor(() => expect(screen.queryByRole("tooltip", { hidden: true })).not.toBeInTheDocument());
      fireEvent.mouseOver(button);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
      });
      expect(screen.queryByRole("tooltip", { hidden: true })).not.toBeInTheDocument();
      cleanup();

      // Elsewhere (the first visit) it keeps its words as its name.
      render(<LocationButton locations={[]} onChange={jest.fn()} />);
      const plain = screen.getByRole("button", { name: "Choose location" });
      expect(plain).not.toHaveAttribute("aria-label");
      expect(plain).toHaveTextContent("Choose location");
    });

    it("offers no suggestion when the browser language names no region", () => {
      languages.mockReturnValue(["en"]);
      renderBar({ locations: [] });
      const popover = openLocation("Choose location");
      expect(within(popover).queryByRole("button", { name: /^Add / })).not.toBeInTheDocument();
    });
  });
});

describe("ScoreMatchesButton", () => {
  it("opens the Score dialog, and waits while a run is being queued", () => {
    const onClick = jest.fn();
    const { rerender } = render(<ScoreMatchesButton onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Score jobs" });
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<ScoreMatchesButton onClick={onClick} busy />);
    expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();
    rerender(<ScoreMatchesButton onClick={onClick} disabled />);
    expect(screen.getByRole("button", { name: "Score jobs" })).toBeDisabled();
  });

  it("says how many free scores are left before it, as its description, and nothing once none are", () => {
    const { rerender } = render(<ScoreMatchesButton onClick={jest.fn()} freeScoresLeft={25} />);
    expect(screen.getByText("25 free scores left")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Score jobs" })).toHaveAccessibleDescription("25 free scores left");
    rerender(<ScoreMatchesButton onClick={jest.fn()} freeScoresLeft={1} />);
    expect(screen.getByRole("button", { name: "Score jobs" })).toHaveAccessibleDescription("1 free score left");
    rerender(<ScoreMatchesButton onClick={jest.fn()} freeScoresLeft={0} />);
    expect(screen.queryByText(/free score/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Score jobs" })).not.toHaveAttribute("aria-describedby");
  });
});

describe("ActionBar", () => {
  it("shows the total and the score action, with no Refresh and no update time (both moved to the search bar)", () => {
    render(<ActionBar total={12} scoreAction={<button type="button">Score 3 jobs</button>} />);
    expect(screen.getByText("12 jobs").closest("p")).toHaveTextContent(/^12 jobs$/);
    expect(screen.getByRole("button", { name: "Score 3 jobs" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Updated/)).not.toBeInTheDocument();
    expect(screen.queryByText(/provider/i)).not.toBeInTheDocument();
  });

  it("says when the total is still loading", () => {
    render(<ActionBar total={null} />);
    expect(screen.getByText("Loading jobs...")).toBeInTheDocument();
  });

  it("says its label instead of the count once the count is known", () => {
    const { rerender } = render(<ActionBar total={null} totalLabel="Newest 1,987 jobs" />);
    expect(screen.getByText("Loading jobs...")).toBeInTheDocument();

    rerender(<ActionBar total={1987} totalLabel="Newest 1,987 jobs" />);
    expect(screen.getByText("Newest 1,987 jobs").closest("p")).toHaveTextContent(/^Newest 1,987 jobs$/);
  });
});

describe("cappedTotalLabel", () => {
  it("names the newest jobs by the size of the cut list, with filters as a part of the same number", () => {
    expect(cappedTotalLabel(1987, false, 1987)).toBe("Newest 1,987 jobs");
    expect(cappedTotalLabel(45, true, 1987)).toBe("45 of the newest 1,987 jobs");
    expect(cappedTotalLabel(1, false, 1)).toBe("Newest 1 job");
  });

  it("falls back to the count, or to the 2,000 cap with filters, without the list's size (an older backend)", () => {
    expect(cappedTotalLabel(1987, false)).toBe("Newest 1,987 jobs");
    expect(cappedTotalLabel(45, true)).toBe("45 of the newest 2,000 jobs");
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
    render(<RunProgressBanner searchRun={null} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps one status region mounted, saying only when a run starts or ends, not every count", () => {
    const { rerender } = render(<RunProgressBanner searchRun={null} />);
    const status = screen.getByRole("status");

    rerender(
      <RunProgressBanner
        searchRun={makeSearchRun({ status: "running", finishedAt: null })}
        matchRuns={[makeMatchRun()]}
      />
    );
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent(/^Searching 2 searches\. Scoring 4 jobs\.$/);
    // The count shows, outside the region.
    expect(screen.getByText("Scoring 1 of 4")).toBeInTheDocument();
    expect(status).not.toContainElement(screen.getByText("Scoring 1 of 4"));

    rerender(<RunProgressBanner searchRun={null} matchRuns={[makeMatchRun({ scored: 3 })]} />);
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent(/^Scoring 4 jobs\.$/);
    expect(screen.getByText("Scoring 3 of 4")).toBeInTheDocument();

    rerender(
      <RunProgressBanner
        searchRun={null}
        matchRuns={[]}
        finishedMatchRuns={[makeMatchRun({ status: "completed", scored: 4 })]}
      />
    );
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toBeEmptyDOMElement();
    expect(screen.getByRole("alert")).toHaveTextContent("Scored 4 jobs.");
  });

  it("shows an active search and an active match with determinate progress", () => {
    render(
      <RunProgressBanner
        searchRun={makeSearchRun({ status: "running", finishedAt: null })}
        matchRuns={[
          makeMatchRun({ free: true, scored: 1, skipped: [{ postingId: "p2", reason: "EXTRACTION_FAILED" }] }),
        ]}
      />
    );
    expect(screen.getByText("Searching 2 searches...")).toBeInTheDocument();
    expect(screen.getByText("Scoring 2 of 4 (free)")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Scoring progress" })).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getByRole("status")).toHaveTextContent(/^Searching 2 searches\. Scoring 4 jobs with your free scores\.$/);
  });

  it("says nothing of an older run's free match while it searches", () => {
    render(
      <RunProgressBanner
        searchRun={makeSearchRun({
          status: "running",
          finishedAt: null,
          freeMatch: { status: "requested", matchRunId: null, postingIds: [], reason: null },
        })}
      />
    );
    expect(screen.getByText("Searching 2 searches...")).toBeInTheDocument();
    expect(screen.queryByText(/free/i)).not.toBeInTheDocument();
  });

  it("does not show progress for a search that already ended", () => {
    render(<RunProgressBanner searchRun={makeSearchRun()} />);
    expect(screen.queryByText(/^Searching/)).not.toBeInTheDocument();
  });

  it("summarizes finished search runs, an older run's free match outcome left out", () => {
    const onDismiss = jest.fn();
    const { rerender } = render(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          freeMatch: { status: "no_results", matchRunId: null, postingIds: [], reason: null },
        })}
        onDismissSearchSummary={onDismiss}
      />
    );
    // Every job found may be hidden: no "there were no jobs" next to "Found 12 jobs".
    expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\.$/);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    rerender(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          status: "partial",
          failures: [{ provider: "jsearch", query: "React", reason: "timeout" }],
        })}
       
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Some job sources took too long to respond, so results may be incomplete. Try searching again in a minute. " +
        "Found 12 jobs, 5 new."
    );
    expect(screen.getByRole("alert")).toHaveClass("MuiAlert-colorWarning");

    rerender(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({ status: "failed", error: "INTERRUPTED", postingsFound: 0 })}
       
      />
    );
    expect(screen.getByText("The search stopped before it finished. Please try again.")).toBeInTheDocument();
  });

  it.each<[string, Array<SearchRun["failures"][number]["reason"] | "mixed">, string]>([
    [
      "rate limited",
      ["rate_limited"],
      "Some job sources are busy right now, so results may be incomplete. Try searching again in a few minutes.",
    ],
    [
      "unavailable",
      ["unavailable"],
      "Some job sources are unavailable right now, so results may be incomplete. Try searching again later.",
    ],
    [
      "failing for mixed reasons",
      ["timeout", "unavailable"],
      "Some job sources did not respond, so results may be incomplete. Try searching again in a minute.",
    ],
  ])("says what to do when sources are %s, without a Refresh button", (_label, reasons, degraded) => {
    render(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          status: "partial",
          failures: reasons.map((reason) => ({ provider: "jsearch", query: "React", reason }) as SearchRun["failures"][number]),
        })}
       
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(`${degraded} Found 12 jobs, 5 new.`);
    expect(screen.getByRole("alert")).not.toHaveTextContent(/Refresh/);
  });

  it("ignores sources that are not set up: such a run reads as completed", () => {
    // Runs stored before the backend stopped sending `not_configured`.
    const notConfigured = {
      provider: "careerjet",
      query: "React",
      reason: "not_configured",
    } as unknown as SearchRun["failures"][number];
    const { rerender } = render(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({ status: "partial", failures: [notConfigured] })}
       
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\.$/);
    expect(screen.getByRole("alert")).toHaveClass("MuiAlert-colorSuccess");

    rerender(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          status: "partial",
          failures: [notConfigured, { provider: "jsearch", query: "React", reason: "rate_limited" }],
        })}
       
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/^Some job sources are busy right now/);
  });

  it("says nothing was found without suggesting broader searches when sources failed", () => {
    const { rerender } = render(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          status: "partial",
          postingsFound: 0,
          newPostings: 0,
          failures: [{ provider: "jsearch", query: "React", reason: "timeout" }],
        })}
       
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Some job sources took too long to respond, so results may be incomplete. Try searching again in a minute. " +
        "No jobs found for these searches."
    );
    expect(screen.getByRole("alert")).not.toHaveTextContent(/broader/);

    rerender(
      <RunProgressBanner searchRun={null} searchSummary={makeSearchRun({ postingsFound: 0, newPostings: 0 })} />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /^No jobs found for these searches\. Try different or broader searches\.$/
    );
    expect(screen.getByRole("alert")).toHaveClass("MuiAlert-colorInfo");
  });

  it("says that active filters may hide some of the jobs found", () => {
    const { rerender } = render(
      <RunProgressBanner searchRun={null} searchSummary={makeSearchRun()} filtersActive />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /^Found 12 jobs, 5 new\. Your filters may hide some of them\.$/
    );

    rerender(<RunProgressBanner searchRun={null} searchSummary={makeSearchRun()} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\.$/);

    // Nothing found: nothing for the filters to hide.
    rerender(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({ postingsFound: 0, newPostings: 0 })}
        filtersActive
       
      />
    );
    expect(screen.getByRole("alert")).not.toHaveTextContent(/filters/);
  });

  it("says nothing and offers nothing for an older run's free match that did not start", () => {
    render(
      <RunProgressBanner
        searchRun={null}
        searchSummary={makeSearchRun({
          freeMatch: { status: "unavailable", matchRunId: null, postingIds: ["p1"], reason: "FREE_MATCH_UNAVAILABLE" },
        })}
        onScoreRemaining={jest.fn()}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\.$/);
    expect(screen.queryByRole("button", { name: "Score them" })).not.toBeInTheDocument();
  });

  it.each<[string, SearchRun["error"], string]>([
    [
      "no job source answered (error null)",
      null,
      "We could not reach our job sources, so no jobs were found. Please try again in a few minutes.",
    ],
    ["an unexpected error (INTERNAL)", "INTERNAL", "Something went wrong on our side while searching. Please try again."],
    ["the run stopped (INTERRUPTED)", "INTERRUPTED", "The search stopped before it finished. Please try again."],
  ])("explains a failed search run when %s", (_label, error, message) => {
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
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(new RegExp(`^${message.replace(/\./g, "\\.")}$`));
  });

  it("summarizes finished match runs with skipped jobs and the cost", () => {
    const { rerender } = render(
      <RunProgressBanner
        searchRun={null}
        finishedMatchRuns={[makeMatchRun({
          status: "completed",
          scored: 3,
          skipped: [{ postingId: "p4", reason: "EXTRACTION_FAILED" }],
          charge: {
            free: false,
            costCents: 4.2,
            promptTokens: 900,
            completionTokens: 120,
            jobsMatched: 3,
            cachedJobs: 1,
            freeMatchUsed: false,
          },
        })]}
      />
    );
    expect(screen.getByText("Scored 3 jobs. 1 could not be analyzed. Charged $0.042.")).toBeInTheDocument();

    rerender(
      <RunProgressBanner
        searchRun={null}
        finishedMatchRuns={[makeMatchRun({
          status: "completed",
          free: true,
          scored: 4,
          charge: {
            free: true,
            costCents: 0,
            promptTokens: 0,
            completionTokens: 0,
            jobsMatched: 4,
            cachedJobs: 4,
            freeMatchUsed: true,
            freeScoresUsed: 4,
          },
        })]}
      />
    );
    expect(screen.getByText("Scored 4 jobs. Used 4 free scores.")).toBeInTheDocument();

    rerender(
      <RunProgressBanner searchRun={null} finishedMatchRuns={[makeMatchRun({ status: "failed", error: "INTERRUPTED", scored: 2 })]} />
    );
    expect(screen.getByText("Scoring stopped before it finished. 2 jobs scored.")).toBeInTheDocument();
  });

  it("says jobs with only a short description in plain words, never as a code", () => {
    const run = (skipped: MatchRun["skipped"]) =>
      makeMatchRun({ status: "completed", scored: 1, total: 1 + skipped.length, skipped });
    const { rerender } = render(
      <RunProgressBanner
        searchRun={null}
        finishedMatchRuns={[run([
          { postingId: "p2", reason: "SHORT_DESCRIPTION" },
          { postingId: "p3", reason: "SHORT_DESCRIPTION" },
        ])]}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /^Scored 1 job\. 2 jobs with only a short description were not scored\.$/
    );

    rerender(
      <RunProgressBanner searchRun={null} finishedMatchRuns={[run([{ postingId: "p2", reason: "SHORT_DESCRIPTION" }])]} />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /^Scored 1 job\. 1 job with only a short description was not scored\.$/
    );
    expect(screen.getByRole("alert")).not.toHaveTextContent(/SHORT_DESCRIPTION/);
  });

  it("tells jobs that left the list apart from jobs that could not be analyzed", () => {
    const run = (skipped: MatchRun["skipped"]) =>
      makeMatchRun({ status: "completed", scored: 1, total: 1 + skipped.length, skipped });
    const { rerender } = render(
      <RunProgressBanner
        searchRun={null}
        finishedMatchRuns={[run([
          { postingId: "p2", reason: "NOT_FOUND" },
          { postingId: "p3", reason: "NOT_FOUND" },
          { postingId: "p4", reason: "EXTRACTION_FAILED" },
        ])]}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /^Scored 1 job\. 2 are no longer in your list\. 1 could not be analyzed\.$/
    );

    rerender(<RunProgressBanner searchRun={null} finishedMatchRuns={[run([{ postingId: "p2", reason: "NOT_FOUND" }])]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/^Scored 1 job\. 1 is no longer in your list\.$/);
  });

  it("says how many free scores a free run used, and that none were when it scored nothing", () => {
    const freeRun = (scored: number, freeScoresUsed: number | undefined) =>
      makeMatchRun({
        status: "completed",
        free: true,
        scored,
        total: 3,
        skipped: [{ postingId: "p1", reason: "EXTRACTION_FAILED" }],
        charge: {
          free: true,
          costCents: 0,
          promptTokens: 900,
          completionTokens: 0,
          jobsMatched: scored,
          cachedJobs: 0,
          freeMatchUsed: scored > 0,
          freeScoresUsed,
        },
      });
    const { rerender } = render(<RunProgressBanner searchRun={null} finishedMatchRuns={[freeRun(0, 0)]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      `None of these jobs could be scored right now. 1 could not be analyzed. ${FREE_SCORES_NOT_USED}`
    );

    rerender(<RunProgressBanner searchRun={null} finishedMatchRuns={[freeRun(1, 1)]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/^Scored 1 job\. 1 could not be analyzed\. Used 1 free score\.$/);

    // An older backend that does not say: the jobs scored are the scores used.
    rerender(<RunProgressBanner searchRun={null} finishedMatchRuns={[freeRun(2, undefined)]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/^Scored 2 jobs\. 1 could not be analyzed\. Used 2 free scores\.$/);
  });

  it("does not say \"No charge\" for a paid run whose charge is not recorded yet", () => {
    const paid = (promptTokens: number, completionTokens: number) =>
      makeMatchRun({
        status: "completed",
        scored: 2,
        charge: {
          free: false,
          costCents: 0,
          promptTokens,
          completionTokens,
          jobsMatched: 2,
          cachedJobs: 0,
          freeMatchUsed: false,
        },
      });
    const { rerender } = render(<RunProgressBanner searchRun={null} finishedMatchRuns={[paid(900, 120)]} />);
    expect(
      screen.getByText(
        "Scored 2 jobs. The charge is still being processed and will show in your billing history."
      )
    ).toBeInTheDocument();

    rerender(<RunProgressBanner searchRun={null} finishedMatchRuns={[paid(0, 0)]} />);
    expect(screen.getByText("Scored 2 jobs. No charge.")).toBeInTheDocument();
  });

  it("says No charge for a run free by rule (no cost, no tokens), never free scores", () => {
    const freeByRule = (promptTokens: number, completionTokens: number) =>
      makeMatchRun({
        status: "completed",
        scored: 40,
        total: 40,
        estimatedCostCents: 0,
        charge: {
          free: false,
          costCents: 0,
          promptTokens,
          completionTokens,
          jobsMatched: 40,
          cachedJobs: 40,
          freeMatchUsed: false,
        },
      });
    const { rerender } = render(<RunProgressBanner searchRun={null} finishedMatchRuns={[freeByRule(0, 0)]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/^Scored 40 jobs\. No charge\.$/);
    expect(screen.queryByText(/free/)).not.toBeInTheDocument();

    // Tokens with no cost recorded: the charge is on its way, even with no estimate.
    rerender(<RunProgressBanner searchRun={null} finishedMatchRuns={[freeByRule(3300, 3500)]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /^Scored 40 jobs\. The charge is still being processed and will show in your billing history\.$/
    );
  });

  describe("auto-score", () => {
    const remaining = { kind: "top" as const, n: 7, filters: { remote: true }, view: "all" as const };
    const outcome = (overrides: Partial<AutoScoreOutcome> = {}): AutoScoreOutcome => ({
      status: "queued",
      skipReason: null,
      matchRunId: "auto-1",
      limitCents: 100,
      candidates: 12,
      inOtherRuns: 0,
      unscorable: 0,
      queued: 12,
      leftUnscored: 0,
      stoppedBy: null,
      estimatedCostCents: 15.2,
      requiredCents: null,
      balanceCents: 900,
      availableCents: 900,
      remainingSelection: null,
      run: null,
      ...overrides,
    });
    const summary = (autoScore: AutoScoreOutcome | null, extra: Partial<SearchRun> = {}) =>
      makeSearchRun({ autoScore, ...extra });

    it("says how many new jobs it could not score for only a short description", () => {
      const { rerender } = render(
        <RunProgressBanner searchRun={null} searchSummary={summary(outcome({ unscorable: 3 }))} />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^Found 12 jobs, 5 new\. Auto-score is scoring 12 new jobs \(about \$0\.16\)\. 3 jobs with only a short description were not scored\.$/
      );

      // Also when nothing else was left to score.
      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(
            outcome({ status: "skipped", skipReason: "no_candidates", queued: 0, candidates: 0, unscorable: 1 })
          )}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^Found 12 jobs, 5 new\. No new jobs to score\. 1 job with only a short description was not scored\.$/
      );
    });

    it("says how many new jobs it scores and about how much, or that it is free on free scores", () => {
      const { rerender } = render(<RunProgressBanner searchRun={null} searchSummary={summary(outcome())} />);
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^Found 12 jobs, 5 new\. Auto-score is scoring 12 new jobs \(about \$0\.16\)\.$/
      );
      expect(screen.getByRole("alert")).toHaveClass("MuiAlert-colorSuccess");
      expect(screen.queryByRole("button", { name: "Score them" })).not.toBeInTheDocument();

      // A run on free scores costs nothing.
      rerender(<RunProgressBanner searchRun={null} searchSummary={summary(outcome({ estimatedCostCents: 0 }))} />);
      expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\. Auto-score is scoring 12 new jobs \(free\)\.$/);

      // The free scores ran out before the new jobs did (no other reason: stoppedBy null).
      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(
            outcome({ queued: 5, estimatedCostCents: 0, leftUnscored: 55, stoppedBy: null, remainingSelection: remaining })
          )}
          onScoreRemaining={jest.fn()}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^Found 12 jobs, 5 new\. Auto-score is scoring 5 new jobs \(free\)\. 55 more were left unscored\. Your free scores covered 5\. The rest cost to score\.Score them$/
      );

      // A paid run that left jobs for its own reason says only that reason.
      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(outcome({ queued: 5, leftUnscored: 7, stoppedBy: "cost_limit" }))}
        />
      );
      expect(screen.getByRole("alert")).not.toHaveTextContent(/free scores/);

      // Every new job was already waiting in another run: nothing to add.
      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(outcome({ queued: 0, inOtherRuns: 1, candidates: 1, leftUnscored: 0 }))}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\.$/);
    });

    it.each<[AutoScoreOutcome["stoppedBy"], string]>([
      ["cost_limit", "7 more were left unscored by your $1.00 limit."],
      ["balance", "7 more were left unscored by your balance."],
      ["job_cap", "7 more were left unscored (at most 200 per search)."],
      ["queue_cap", "7 more were left unscored (the scoring queue is full)."],
    ])("says why jobs were left unscored (%s) and offers Score them", (stoppedBy, left) => {
      const onScoreRemaining = jest.fn();
      render(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(outcome({ queued: 5, leftUnscored: 7, stoppedBy, remainingSelection: remaining }))}
          onScoreRemaining={onScoreRemaining}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(`Auto-score is scoring 5 new jobs (about $0.16). ${left}`);
      fireEvent.click(screen.getByRole("button", { name: "Score them" }));
      expect(onScoreRemaining).toHaveBeenCalledWith(remaining);
    });

    it("says one more was left in the singular, and offers Score them without a count when none was left", () => {
      const { rerender } = render(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(
            outcome({ queued: 5, leftUnscored: 1, stoppedBy: "cost_limit", remainingSelection: { ...remaining, n: 1 } })
          )}
          onScoreRemaining={jest.fn()}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent("1 more was left unscored by your $1.00 limit.");

      // A recovered outcome: what was left is not known exactly, but it can still be scored.
      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(outcome({ queued: 5, remainingSelection: { ...remaining, n: 200 } }))}
          onScoreRemaining={jest.fn()}
        />
      );
      expect(screen.getByRole("alert")).not.toHaveTextContent(/left unscored/);
      expect(screen.getByRole("button", { name: "Score them" })).toBeInTheDocument();
    });

    it("adds nothing when every new job is already waiting in another run, or when it was off", () => {
      const { rerender } = render(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(
            outcome({ status: "skipped", skipReason: "no_candidates", queued: 0, inOtherRuns: 25, candidates: 25, matchRunId: null })
          )}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\.$/);

      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(outcome({ status: "skipped", skipReason: "disabled", queued: 0, matchRunId: null }))}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\.$/);

      rerender(<RunProgressBanner searchRun={null} searchSummary={summary(null)} />);
      expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\.$/);
      // Only the toast's own Close: no Score them, no Change.
      expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Close"]);
    });

    it("says there were no new jobs to score only when the search found jobs", () => {
      const noCandidates = outcome({ status: "skipped", skipReason: "no_candidates", queued: 0, candidates: 0, matchRunId: null });
      const { rerender } = render(<RunProgressBanner searchRun={null} searchSummary={summary(noCandidates)} />);
      expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\. No new jobs to score\.$/);

      rerender(
        <RunProgressBanner searchRun={null} searchSummary={summary(noCandidates, { postingsFound: 0, newPostings: 0 })} />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^No jobs found for these searches\. Try different or broader searches\.$/
      );
    });

    it("explains a lack of balance with Add balance, and a limit too low with Change", () => {
      const onChangeAutoScore = jest.fn();
      const { rerender } = render(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(
            outcome({
              status: "skipped",
              skipReason: "insufficient_balance",
              queued: 0,
              leftUnscored: 12,
              matchRunId: null,
              requiredCents: 1.5,
              availableCents: 0,
              remainingSelection: remaining,
            })
          )}
          onScoreRemaining={jest.fn()}
          onChangeAutoScore={onChangeAutoScore}
        />
      );
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(/^Found 12 jobs, 5 new\. Not enough balance to score new jobs\./);
      expect(alert).toHaveClass("MuiAlert-colorWarning");
      expect(within(alert).getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
      expect(within(alert).getByRole("button", { name: "Score them" })).toBeInTheDocument();

      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(
            outcome({ status: "skipped", skipReason: "limit_too_low", queued: 0, leftUnscored: 12, matchRunId: null })
          )}
          onChangeAutoScore={onChangeAutoScore}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent("Your auto-score limit is too low to score a job.");
      fireEvent.click(screen.getByRole("button", { name: "Change" }));
      expect(onChangeAutoScore).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("button", { name: "Score them" })).not.toBeInTheDocument();
    });

    it("explains a full queue, an incomplete profile and a run that could not start", () => {
      const onScoreRemaining = jest.fn();
      const { rerender } = render(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(outcome({ status: "skipped", skipReason: "queue_full", queued: 0, leftUnscored: 12, matchRunId: null }))}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Found 12 jobs, 5 new. Too many scoring requests are waiting. New jobs were not scored."
      );
      expect(screen.getByRole("alert")).toHaveClass("MuiAlert-colorWarning");

      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(outcome({ status: "skipped", skipReason: "profile_incomplete", queued: 0, matchRunId: null }))}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/^Found 12 jobs, 5 new\. Add your profile to score jobs\./);
      expect(screen.getByRole("alert")).toHaveClass("MuiAlert-colorInfo");
      expect(screen.getByRole("link", { name: "Go to my profile" })).toHaveAttribute("href", "/dashboard/profile");

      const notStarted = { ...remaining, n: 200 };
      rerender(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(
            outcome({ status: "not_started", queued: 0, matchRunId: null, remainingSelection: notStarted })
          )}
          onScoreRemaining={onScoreRemaining}
        />
      );
      expect(screen.getByText("Found 12 jobs, 5 new. New jobs could not be scored automatically.")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Score them" }));
      expect(onScoreRemaining).toHaveBeenCalledWith(notStarted);
    });

    it("asks for balance as a warning when it could not score for the balance, with one Score them", () => {
      const onScoreRemaining = jest.fn();
      const noBalance = summary(
        outcome({
          status: "skipped",
          skipReason: "insufficient_balance",
          queued: 0,
          leftUnscored: 12,
          matchRunId: null,
          remainingSelection: remaining,
        }),
        // An older run's free match that did not start adds nothing.
        { freeMatch: { status: "unavailable", matchRunId: null, postingIds: ["p1"], reason: null } }
      );
      render(<RunProgressBanner searchRun={null} searchSummary={noBalance} onScoreRemaining={onScoreRemaining} />);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(/^Found 12 jobs, 5 new\. Not enough balance to score new jobs\./);
      expect(alert).toHaveClass("MuiAlert-colorWarning");
      expect(within(alert).getByRole("link", { name: "Add balance" })).toBeInTheDocument();
      const buttons = within(alert).getAllByRole("button", { name: "Score them" });
      expect(buttons).toHaveLength(1);
      fireEvent.click(buttons[0]);
      expect(onScoreRemaining).toHaveBeenCalledWith(remaining);
    });

    it("keeps the degraded warning first and the auto-score sentence last", () => {
      render(
        <RunProgressBanner
          searchRun={null}
          searchSummary={summary(outcome({ queued: 3, estimatedCostCents: 4 }), {
            status: "partial",
            failures: [{ provider: "jsearch", query: "React", reason: "timeout" }],
          })}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Some job sources took too long to respond, so results may be incomplete. Try searching again in a minute. " +
          "Found 12 jobs, 5 new. Auto-score is scoring 3 new jobs (about $0.04)."
      );
    });
  });

  describe("scoring queue", () => {
    const waiting = (overrides: Partial<MatchRun>) =>
      makeMatchRun({ status: "queued", startedAt: null, scored: 0, queuePosition: 1, ...overrides });

    it("shows the running bulk run and each run waiting behind it, with its cost and Cancel", () => {
      const onCancel = jest.fn();
      const auto = waiting({ id: "auto-1", origin: "auto", total: 40, estimatedCostCents: 52.3 });
      const free = waiting({ id: "free-2", free: true, total: 25, queuePosition: 2 });
      render(
        <RunProgressBanner
          searchRun={null}
          matchRuns={[
            makeMatchRun({ scored: 2 }),
            auto,
            free,
            makeMatchRun({ id: "card-1", lane: "single", origin: "card", scored: 0, total: 1 }),
          ]}
          onCancelMatchRun={onCancel}
          cancellingRunIds={new Set(["free-2"])}
        />
      );
      // The card's job shows its own state on the card.
      expect(screen.getByText("Scoring 2 of 4")).toBeInTheDocument();
      expect(screen.queryByText(/of 1$/)).not.toBeInTheDocument();
      const rows = within(screen.getByRole("list", { name: "Waiting to be scored" })).getAllByRole("listitem");
      expect(rows.map((row) => row.textContent)).toEqual(["40 more waiting (about $0.53)Cancel", "25 more waiting (free)Cancel"]);

      fireEvent.click(within(rows[0]).getByRole("button", { name: "Cancel: 40 more waiting (about $0.53)" }));
      expect(onCancel).toHaveBeenCalledWith(auto);
      expect(within(rows[1]).getByRole("button", { name: "Cancel: 25 more waiting (free)" })).toBeDisabled();
    });

    it("counts only the run's own jobs, never a skipped job that is not one of them", () => {
      render(
        <RunProgressBanner
          searchRun={null}
          matchRuns={[
            makeMatchRun({
              postingIds: ["p1", "p2", "p3", "p4"],
              total: 4,
              scored: 1,
              skipped: [
                { postingId: "p2", reason: "EXTRACTION_FAILED" },
                { postingId: "gone-1", reason: "NOT_FOUND" },
                { postingId: "gone-2", reason: "NOT_FOUND" },
              ],
            }),
          ]}
        />
      );
      expect(screen.getByText("Scoring 2 of 4")).toBeInTheDocument();
      expect(screen.getByRole("progressbar", { name: "Scoring progress" })).toHaveAttribute("aria-valuenow", "50");
    });

    it("says what waits when nothing runs yet, and offers no Cancel without a handler", () => {
      render(<RunProgressBanner searchRun={null} matchRuns={[waiting({ total: 12, estimatedCostCents: 15 })]} />);
      expect(screen.getByRole("list", { name: "Waiting to be scored" })).toHaveTextContent(/^12 waiting \(about \$0\.15\)$/);
      // Nothing runs yet: nothing to announce.
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Cancel/ })).not.toBeInTheDocument();
    });

    it("says a paid run that costs nothing waits at no cost, never free", () => {
      render(<RunProgressBanner searchRun={null} matchRuns={[waiting({ total: 4, estimatedCostCents: 0 })]} />);
      expect(screen.getByRole("list", { name: "Waiting to be scored" })).toHaveTextContent(/^4 waiting \(no cost\)$/);
    });
  });

  describe("match summaries", () => {
    const noCharge = {
      free: false,
      costCents: 0,
      promptTokens: 0,
      completionTokens: 0,
      jobsMatched: 0,
      cachedJobs: 0,
      freeMatchUsed: false,
    };

    it.each<[MatchRun["status"], MatchRun["error"], string, string]>([
      ["cancelled", "CANCELLED", "Cancelled. No charge.", "Info"],
      ["cancelled", "AUTO_SCORE_OFF", "Cancelled because auto-score was turned off. No charge.", "Info"],
      ["cancelled", "EXPIRED", "Waited too long and was cancelled. No charge.", "Warning"],
      ["failed", "INSUFFICIENT_BALANCE", "Stopped: not enough balance. No charge.", "Error"],
      ["failed", "COST_LIMIT", "Stopped at the cost you agreed to. No charge.", "Error"],
      ["failed", "INTERNAL", "Scoring failed. Please try again. No charge.", "Error"],
    ])("explains a %s run (%s)", (status, error, message, color) => {
      render(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[makeMatchRun({ status, error, scored: 0, charge: noCharge })]}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(new RegExp(`^${message.replace(/[.$()]/g, "\\$&")}$`));
      expect(screen.getByRole("alert")).toHaveClass(`MuiAlert-color${color}`);
    });

    it("says a cancelled free run used no free scores", () => {
      render(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[
            makeMatchRun({
              status: "cancelled",
              error: "CANCELLED",
              free: true,
              scored: 0,
              charge: { ...noCharge, free: true, freeScoresUsed: 0 },
            }),
          ]}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/^Cancelled\. Your free scores were not used\.$/);
    });

    it("tells hidden jobs and jobs over the balance or the agreed cost apart", () => {
      const { rerender } = render(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[
            makeMatchRun({
              status: "completed",
              scored: 2,
              skipped: [
                { postingId: "p1", reason: "HIDDEN" },
                { postingId: "p2", reason: "HIDDEN" },
                { postingId: "p3", reason: "INSUFFICIENT_BALANCE" },
                { postingId: "p4", reason: "COST_LIMIT" },
                { postingId: "p5", reason: "COST_LIMIT" },
              ],
            }),
          ]}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^Scored 2 jobs\. 2 were hidden\. 1 was not scored: not enough balance\. 2 were not scored: they would cost more than agreed\.$/
      );

      rerender(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[
            makeMatchRun({
              status: "completed",
              scored: 1,
              skipped: [
                { postingId: "p1", reason: "HIDDEN" },
                { postingId: "p2", reason: "INSUFFICIENT_BALANCE" },
                { postingId: "p3", reason: "INSUFFICIENT_BALANCE" },
                { postingId: "p4", reason: "COST_LIMIT" },
              ],
            }),
          ]}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^Scored 1 job\. 1 was hidden\. 2 were not scored: not enough balance\. 1 was not scored: it would cost more than agreed\.$/
      );
    });

    it("names the job of a one-job run that could not score it, when its title is known", () => {
      const jobTitleOf = (postingId: string) => (postingId === "p1" ? "Backend Developer" : null);
      const card = (overrides: Partial<MatchRun>) =>
        makeMatchRun({ lane: "single", origin: "card", postingIds: ["p1"], total: 1, scored: 0, charge: noCharge, ...overrides });
      const { rerender } = render(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[card({ status: "failed", error: "INSUFFICIENT_BALANCE" })]}
          jobTitleOf={jobTitleOf}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/^Could not score "Backend Developer": not enough balance\. No charge\.$/);
      expect(screen.getByRole("alert")).toHaveClass("MuiAlert-colorError");

      rerender(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[card({ status: "completed", skipped: [{ postingId: "p1", reason: "COST_LIMIT" }] })]}
          jobTitleOf={jobTitleOf}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^Could not score "Backend Developer": it would cost more than agreed\. No charge\.$/
      );

      rerender(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[card({ status: "completed", skipped: [{ postingId: "p1", reason: "SHORT_DESCRIPTION" }] })]}
          jobTitleOf={jobTitleOf}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(
        /^Could not score "Backend Developer": it only has a short description\. No charge\.$/
      );

      rerender(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[card({ status: "failed", error: "INTERNAL" })]}
          jobTitleOf={jobTitleOf}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/^Could not score "Backend Developer"\. Please try again\. No charge\.$/);

      // Unknown title, or more than one job: the generic summary.
      rerender(
        <RunProgressBanner
          searchRun={null}
          finishedMatchRuns={[card({ postingIds: ["p9"], status: "failed", error: "INSUFFICIENT_BALANCE" })]}
          jobTitleOf={jobTitleOf}
        />
      );
      expect(screen.getByRole("alert")).toHaveTextContent(/^Stopped: not enough balance\. No charge\.$/);
    });

    it("shows a summary per finished run, each dismissed on its own", () => {
      const onDismiss = jest.fn();
      const free = makeMatchRun({ id: "free-1", status: "completed", scored: 4 });
      const auto = makeMatchRun({ id: "auto-1", status: "completed", scored: 2 });
      render(<RunProgressBanner searchRun={null} finishedMatchRuns={[free, auto]} onDismissMatchSummary={onDismiss} />);
      const alerts = screen.getAllByRole("alert");
      expect(alerts.map((alert) => alert.textContent)).toEqual(["Scored 4 jobs.", "Scored 2 jobs."]);
      fireEvent.click(within(alerts[1]).getByRole("button", { name: "Close" }));
      expect(onDismiss).toHaveBeenCalledWith(auto);
    });
  });
});

describe("SavedSearchesTab", () => {
  const saved: SavedJobSearch = {
    id: "s1",
    name: "Frontend roles",
    queries: ["React developer", "Vue"],
    locations: ["AR", "BR"],
    filters: { remote: true },
    sort: "match",
    aiQueryKeys: ["react developer"],
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  };

  it("lists the queries with AI sparkles, the Location, the filters and the sort, and runs a search", () => {
    const onLoad = jest.fn();
    render(
      <SavedSearchesTab
        savedSearches={[{ ...saved, filters: { remote: true, titleExcludes: ["Senior"], datePosted: "week" } }]}
        isLoading={false} onRetry={jest.fn()}
        onLoad={onLoad}
        onDelete={jest.fn()}
      />
    );
    const queries = screen.getByRole("list", { name: "Searches in Frontend roles" });
    expect(within(queries).getAllByRole("listitem")).toHaveLength(2);
    expect(within(queries).getAllByTitle("Suggested by AI")).toHaveLength(1);
    const location = screen.getByRole("list", { name: "Location of Frontend roles" });
    expect(within(location).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Argentina", "Brazil"]);
    const filters = screen.getByRole("list", { name: "Filters in Frontend roles" });
    expect(within(filters).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Past week",
      "Title not: Senior",
      "Remote",
    ]);
    expect(screen.getByText("Sorted by Best match")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Run search" }));
    expect(onLoad).toHaveBeenCalledWith(expect.objectContaining({ id: "s1" }));
  });

  it("says that a saved search without a Location runs with the current one", () => {
    render(
      <SavedSearchesTab
        savedSearches={[{ ...saved, locations: [] }]}
        isLoading={false}
        onRetry={jest.fn()}
        onLoad={jest.fn()}
        onDelete={jest.fn()}
      />
    );
    expect(screen.queryByRole("list", { name: "Location of Frontend roles" })).not.toBeInTheDocument();
    expect(screen.getByText("Not saved: runs with your current Location")).toBeInTheDocument();
  });

  it("shows the saved filters one chip per field, like the filter row", () => {
    const titles = ["Senior", "Lead", "SAP", ".NET", "Analista", "Principal", "Forward", "Staff"];
    render(
      <SavedSearchesTab
        savedSearches={[{ ...saved, filters: { titleExcludes: titles, remote: true, eligibleCountries: ["AR", "BR"] } }]}
        isLoading={false} onRetry={jest.fn()}
        onLoad={jest.fn()}
        onDelete={jest.fn()}
      />
    );
    const filters = screen.getByRole("list", { name: "Filters in Frontend roles" });
    expect(within(filters).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Title not: Senior, Lead +6",
      "Remote",
      "Open to: Argentina, Brazil",
    ]);
    // Read-only: no remove or open controls.
    expect(within(filters).queryByRole("button")).not.toBeInTheDocument();
  });

  it("summarizes legacy saved filters without provider names and without crashing", () => {
    const legacy = { ...saved, filters: { matchTier: "strong", sources: ["jsearch"] } as SavedJobSearch["filters"] };
    render(
      <SavedSearchesTab savedSearches={[legacy]} isLoading={false} onRetry={jest.fn()} onLoad={jest.fn()} onDelete={jest.fn()} />
    );
    const filters = screen.getByRole("list", { name: "Filters in Frontend roles" });
    expect(within(filters).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Strong match"]);
    expect(screen.queryByText(/jsearch/i)).not.toBeInTheDocument();
  });

  it("offers the save action and explains how to save a first search", () => {
    render(
      <SavedSearchesTab
        savedSearches={[]}
        isLoading={false} onRetry={jest.fn()}
        onLoad={jest.fn()}
        onDelete={jest.fn()}
        saveAction={<button type="button">Save current search</button>}
      />
    );
    expect(screen.getByRole("button", { name: "Save current search" })).toBeInTheDocument();
    expect(screen.getByText("No saved searches yet")).toBeInTheDocument();
    expect(
      screen.getByText("Set up your searches and filters on the Jobs tab, then use Save search.")
    ).toBeInTheDocument();
  });

  it("offers a retry when the list could not be loaded", () => {
    const onRetry = jest.fn();
    render(
      <SavedSearchesTab
        savedSearches={[]}
        isLoading={false}
        error={new Error("request failed")}
        onRetry={onRetry}
        onLoad={jest.fn()}
        onDelete={jest.fn()}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load your saved searches.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("disables Run search while disabled, but not Delete", () => {
    const onLoad = jest.fn();
    render(
      <SavedSearchesTab
        savedSearches={[saved]}
        isLoading={false}
        onRetry={jest.fn()}
        onLoad={onLoad}
        onDelete={jest.fn()}
        disabled
      />
    );
    expect(screen.getByRole("button", { name: "Run search" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete saved search Frontend roles" })).toBeEnabled();
  });

  it("deletes only after confirmation", async () => {
    const onDelete = jest.fn();
    render(
      <SavedSearchesTab savedSearches={[saved]} isLoading={false} onRetry={jest.fn()} onLoad={jest.fn()} onDelete={onDelete} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete saved search Frontend roles" }));
    expect(onDelete).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog", { name: "Delete saved search?" });
    expect(dialog).toHaveAccessibleDescription('"Frontend roles" will be removed.');
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(saved));
  });
});

describe("JobSearchBar: Location not required", () => {
  it("searches without a Location and asks for none", () => {
    const onSearch = jest.fn();
    const onAdd = jest.fn(() => "added" as const);
    render(
      <JobSearchBar
        queries={["React developer", "TypeScript"]}
        onAdd={onAdd}
        onRemove={jest.fn()}
        onSuggest={jest.fn()}
        onSearch={onSearch}
        locations={[]}
        onLocationsChange={jest.fn()}
        locationRequired={false}
      />
    );
    const search = screen.getByRole("button", { name: "Search" });
    expect(search).toBeEnabled();
    expect(search).not.toHaveAccessibleDescription();
    expect(screen.queryByText("Choose a location to search")).not.toBeInTheDocument();
    expect(screen.getByText("2 searches for jobs anywhere")).toBeInTheDocument();

    fireEvent.click(search);
    expect(onSearch).toHaveBeenCalledTimes(1);

    // Shift+Enter adds what was typed and searches: no Location popover.
    const input = screen.getByRole("textbox", { name: "Search jobs" });
    fireEvent.change(input, { target: { value: "Go" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(onAdd).toHaveBeenCalledWith("Go");
    expect(onSearch).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("dialog", { name: "Location" })).not.toBeInTheDocument();
  });
});
