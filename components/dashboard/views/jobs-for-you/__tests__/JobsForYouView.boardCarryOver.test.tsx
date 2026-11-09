// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  PATH,
  mockHistory,
  mockCurrentSearch,
  mockSearchOf,
  mockNotify,
  mockRouter,
  api,
  makeFeed,
  firstTimeStatus,
  makeDraft,
  makeSearchRun,
  apiError,
  advance,
  renderView,
  itemA,
  itemB,
  TOAST_DURATION_MS,
  BOARD_CARRY_OVER_MESSAGE,
  DRAFT_SAVE_DEBOUNCE_MS,
} from "./JobsForYouView.harness";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { SearchRun } from "@/types/jobs.types";

describe("JobsForYouView: the search carried over from the job board", () => {
  const BOARD_SEARCH = "from=board&q=react+developer&q=node&where=AR,CL&sort=posted&remote=true&title=Lead";

  beforeEach(() => {
    // A test above makes the router commit its replaces late: here they land at once again.
    mockRouter.replace.mockImplementation((href: string) => {
      mockHistory[mockHistory.length - 1] = mockSearchOf(href);
      mockNotify();
    });
  });

  it("fills the draft with one save, runs nothing, and leaves the filters and sort in the URL", async () => {
    jest.useFakeTimers();
    api.getSearchDraft.mockResolvedValue(
      makeDraft({ queries: ["Old search"], locations: ["BR"], filters: { hideStale: true }, sort: "found" })
    );
    renderView(BOARD_SEARCH);

    expect(await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).toBeInTheDocument();
    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["react developer", "node"],
      locations: ["AR", "CL"],
      filters: { remote: true, titleIncludes: ["Lead"] },
      sort: "posted",
    });
    expect(mockCurrentSearch()).toBe("sort=posted&remote=true&title=Lead");
    expect(mockRouter.replace).toHaveBeenCalledWith(`${PATH}?sort=posted&remote=true&title=Lead`, { scroll: false });
    expect(
      within(screen.getByRole("list", { name: "Search queries" })).getByText("react developer")
    ).toBeInTheDocument();

    // Nothing else is saved or started afterwards.
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("shows a first-time user the normal page, with no profile build", async () => {
    api.getSearchStatus.mockResolvedValue(firstTimeStatus());
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: [] }));
    renderView("from=board&q=react&where=AR");

    expect(await screen.findByRole("button", { name: "Filters" })).toBeInTheDocument();
    expect(await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Find my jobs" })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(api.putSearchDraft).toHaveBeenCalledWith(
        expect.objectContaining({ queries: ["react"], locations: ["AR"] })
      )
    );
    expect(api.buildQueries).not.toHaveBeenCalled();
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("brings the board search's jobs into the inbox of a returning user too, with the filters it carried", async () => {
    let imported = false;
    api.getFeed.mockImplementation(async () => makeFeed(imported ? [itemA(), itemB()] : [itemB()]));
    api.importBoardJobs.mockImplementation(async () => {
      imported = true;
      return { added: 1 };
    });
    renderView("from=board&q=react&where=AR&remote=true&notTitle=Senior");

    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(api.importBoardJobs).toHaveBeenCalledTimes(1);
    expect(api.importBoardJobs).toHaveBeenCalledWith({
      q: ["react"],
      where: ["AR"],
      remote: true,
      titleExcludes: ["Senior"],
    });
    // Nothing runs: no search, no score, no AI.
    expect(api.startSearchRun).not.toHaveBeenCalled();
    expect(api.startMatchRun).not.toHaveBeenCalled();
    expect(api.buildQueries).not.toHaveBeenCalled();
  });

  it("waits for the board's jobs with filters on too, never saying no job matches them while they come in", async () => {
    let imported = false;
    let finish: () => void = () => undefined;
    api.getFeed.mockImplementation(async () => makeFeed(imported ? [itemA()] : []));
    api.importBoardJobs.mockReturnValue(
      new Promise((resolve) => {
        finish = () => {
          imported = true;
          resolve({ added: 1 });
        };
      })
    );
    renderView("from=board&q=react&remote=true");

    expect(await screen.findByText("Loading jobs")).toBeInTheDocument();
    await waitFor(() => expect(mockCurrentSearch()).toBe("remote=true"));
    expect(screen.getByText("Loading jobs")).toBeInTheDocument();
    expect(screen.queryByText("No jobs match these filters")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();

    await act(async () => finish());
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });

  it("brings nothing over while a search runs: that search keeps All, and the board's words wait in the search bar", async () => {
    api.getLatestSearchRun.mockResolvedValue({ run: makeSearchRun({ status: "running", finishedAt: null }) });
    // The running search has found no jobs yet.
    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView("from=board&q=react&where=AR");

    expect(await screen.findByText("Searching for jobs")).toBeInTheDocument();
    await waitFor(() =>
      expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["react"], locations: ["AR"] }))
    );
    expect(api.importBoardJobs).not.toHaveBeenCalled();
    expect(screen.queryByText(/Could not bring/)).not.toBeInTheDocument();
  });

  it("says nothing failed when a search started meanwhile took the board's place (409 SEARCH_IN_PROGRESS)", async () => {
    api.importBoardJobs.mockRejectedValue(
      apiError(409, {
        statusCode: 409,
        code: "SEARCH_IN_PROGRESS",
        message: "A search is already running for this account.",
        details: { runId: "run-a" },
      })
    );
    renderView("from=board&q=react&where=AR");

    await waitFor(() => expect(api.importBoardJobs).toHaveBeenCalledTimes(1));
    await act(async () => undefined);
    expect(screen.queryByText(/Could not bring/)).not.toBeInTheDocument();
  });

  it("says when the board's jobs could not come over, and keeps the carried search", async () => {
    api.importBoardJobs.mockRejectedValue(apiError(500, "boom"));
    renderView("from=board&q=react&where=AR");

    expect(
      await screen.findByText("Could not bring the job board's jobs over. Search to find them.")
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["react"], locations: ["AR"] }))
    );
  });

  it("brings no jobs over for a returning user whose board visit had no words or Location", async () => {
    renderView("from=board&remote=true");

    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    await waitFor(() => expect(mockCurrentSearch()).toBe("remote=true"));
    expect(api.importBoardJobs).not.toHaveBeenCalled();
  });

  it("keeps the user's Location when the board had none", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: ["BR"] }));
    renderView("from=board&q=react");

    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
    expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["react"], locations: ["BR"] }));
    expect(mockCurrentSearch()).toBe("");
  });

  it("puts the old words back on Undo, and offers no Undo when there were none", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: ["Old search", "Vue"], locations: ["AR"] }));
    const { unmount } = renderView("from=board&q=react");

    const toast = (await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    await waitFor(() =>
      expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["react"] }))
    );
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
    await waitFor(
      () =>
        expect(api.putSearchDraft).toHaveBeenLastCalledWith(
          expect.objectContaining({ queries: ["Old search", "Vue"] })
        ),
      { timeout: 3000 }
    );
    unmount();

    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: ["AR"] }));
    renderView("from=board&q=react");
    const second = (await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    expect(within(second).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
  });

  /** A returning user's draft: words, Location, filters (some the board cannot carry) and sort. */
  const returningDraft = () =>
    makeDraft({
      queries: ["react"],
      locations: ["US"],
      filters: { hideViewed: true, matchTiers: ["strong"], remote: true },
      sort: "posted",
    });

  it("keeps Hide viewed and Match score, which the board cannot carry", async () => {
    api.getSearchDraft.mockResolvedValue(returningDraft());
    renderView("from=board&q=python&where=AR");

    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["python"],
      locations: ["AR"],
      filters: { hideViewed: true, matchTiers: ["strong"] },
      sort: "found",
    });
    await waitFor(() => expect(mockCurrentSearch()).toBe("hideViewed=1&match=strong"));

    // The URL now shows them: nothing else is saved.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, DRAFT_SAVE_DEBOUNCE_MS + 100));
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
  });

  it("puts the whole draft back on Undo in one save: words, Location, filters and sort", async () => {
    api.getSearchDraft.mockResolvedValue(returningDraft());
    renderView("from=board&q=python&where=AR");

    const toast = (await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockCurrentSearch()).toBe("hideViewed=1&match=strong"));
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(2));
    expect(api.putSearchDraft).toHaveBeenLastCalledWith({
      queries: ["react"],
      locations: ["US"],
      filters: { hideViewed: true, matchTiers: ["strong"], remote: true },
      sort: "posted",
    });
    await waitFor(() =>
      expect(mockCurrentSearch()).toBe("sort=posted&remote=true&hideViewed=1&match=strong")
    );
    expect(within(screen.getByRole("list", { name: "Search queries" })).getByText("react")).toBeInTheDocument();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, DRAFT_SAVE_DEBOUNCE_MS + 100));
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
  });

  describe("Undo for a returning user, whatever the board replaced", () => {
    /** The toast's own time runs only while the window is in front. */
    let hasFocus: jest.SpyInstance;
    beforeEach(() => {
      hasFocus = jest.spyOn(document, "hasFocus").mockReturnValue(true);
    });
    afterEach(() => hasFocus.mockRestore());

    const carryOverToast = async () =>
      (await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).closest("[role='alert'], [role='status']") as HTMLElement;

    it("offers Undo when the board carried only a sort, keeps it up, and Undo puts the filters and sort back", async () => {
      jest.useFakeTimers();
      api.getSearchDraft.mockResolvedValue(
        makeDraft({ queries: ["react"], locations: ["US"], filters: { remote: true, titleExcludes: ["Senior"] }, sort: "match" })
      );
      renderView("from=board&sort=posted");

      const toast = await carryOverToast();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
      expect(api.putSearchDraft).toHaveBeenCalledWith({
        queries: ["react"],
        locations: ["US"],
        filters: {},
        sort: "posted",
      });
      await waitFor(() => expect(mockCurrentSearch()).toBe("sort=posted"));

      // Long after a toast without Undo would have closed.
      await advance(TOAST_DURATION_MS * 3);
      expect(toast).toBeInTheDocument();
      fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

      expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(2));
      expect(api.putSearchDraft).toHaveBeenLastCalledWith({
        queries: ["react"],
        locations: ["US"],
        filters: { remote: true, titleExcludes: ["Senior"] },
        sort: "match",
      });
      await waitFor(() => expect(mockCurrentSearch()).toBe("sort=match&remote=true&notTitle=Senior"));
    });

    it("offers no Undo to a new user with an empty draft, and that toast closes by itself", async () => {
      jest.useFakeTimers();
      api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: [] }));
      renderView("from=board&q=react&where=AR&sort=posted&remote=true");

      const toast = await carryOverToast();
      expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
      await waitFor(() =>
        expect(api.putSearchDraft).toHaveBeenCalledWith({
          queries: ["react"],
          locations: ["AR"],
          filters: { remote: true },
          sort: "posted",
        })
      );

      await advance(TOAST_DURATION_MS);
      expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
    });

    it("drops Undo once the draft changes (a word added), so nothing is put back, and the toast then closes by itself", async () => {
      jest.useFakeTimers();
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      const toast = await carryOverToast();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(mockCurrentSearch()).toBe("hideViewed=1&match=strong"));
      // The draft holds the board's search: Undo is still offered.
      expect(within(toast).getByRole("button", { name: "Undo" })).toBeInTheDocument();

      const input = screen.getByRole("textbox", { name: "Search jobs" });
      fireEvent.change(input, { target: { value: "Django" } });
      fireEvent.keyDown(input, { key: "Enter" });

      await waitFor(() => expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument());
      expect(toast).toHaveTextContent(BOARD_CARRY_OVER_MESSAGE);
      await advance(DRAFT_SAVE_DEBOUNCE_MS);
      expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
      expect(api.putSearchDraft).toHaveBeenLastCalledWith({
        queries: ["python", "Django"],
        locations: ["AR"],
        filters: { hideViewed: true, matchTiers: ["strong"] },
        sort: "found",
      });
      await advance(TOAST_DURATION_MS);
      expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
      expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
    });

    it("puts the whole draft back on an Undo pressed as soon as the toast shows", async () => {
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      fireEvent.click(within(await carryOverToast()).getByRole("button", { name: "Undo" }));

      expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
      await waitFor(() =>
        expect(api.putSearchDraft).toHaveBeenLastCalledWith({
          queries: ["react"],
          locations: ["US"],
          filters: { hideViewed: true, matchTiers: ["strong"], remote: true },
          sort: "posted",
        })
      );
      await waitFor(() =>
        expect(mockCurrentSearch()).toBe("sort=posted&remote=true&hideViewed=1&match=strong")
      );
    });

    it("leaves no from, q or where in the URL after an Undo whose write discarded the carry-over's own replace", async () => {
      // The carry-over's replace waits for the server: Undo's write starts first, and Next discards it.
      mockRouter.replace.mockImplementationOnce(() => undefined);
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      const toast = await carryOverToast();
      expect(mockRouter.replace).toHaveBeenNthCalledWith(1, `${PATH}?hideViewed=1&match=strong`, {
        scroll: false,
      });
      expect(mockCurrentSearch()).toBe("from=board&q=python&where=AR");
      fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

      await waitFor(() =>
        expect(mockCurrentSearch()).toBe("sort=posted&remote=true&hideViewed=1&match=strong")
      );
    });

    it("closes the toast, Undo included, once a search started; Undo hides while it starts", async () => {
      let started: (run: SearchRun) => void = () => undefined;
      api.startSearchRun.mockReturnValue(new Promise<SearchRun>((resolve) => (started = resolve)));
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      const toast = await carryOverToast();
      expect(within(toast).getByRole("button", { name: "Undo" })).toBeInTheDocument();
      const search = screen.getByRole("button", { name: "Search" });
      await waitFor(() => expect(search).toBeEnabled());
      fireEvent.click(search);

      // The draft it sends cannot change while it starts.
      expect(toast).toBeInTheDocument();
      expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
      await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledTimes(1));
      expect(toast).toBeInTheDocument();

      await act(async () => started(makeSearchRun({ status: "queued", finishedAt: null })));
      await waitFor(() => expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument());
    });

    it.each([
      [
        "another search is running (409)",
        apiError(409, {
          statusCode: 409,
          code: "SEARCH_IN_PROGRESS",
          message: "A search is already running",
          details: { runId: "search-9" },
        }),
      ],
      ["the network fails", new TypeError("Failed to fetch")],
    ])("keeps the toast and its Undo when a search cannot start because %s", async (_label, error) => {
      let refuse: (reason: unknown) => void = () => undefined;
      api.startSearchRun.mockReturnValue(new Promise<SearchRun>((_resolve, reject) => (refuse = reject)));
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      const toast = await carryOverToast();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
      const search = screen.getByRole("button", { name: "Search" });
      await waitFor(() => expect(search).toBeEnabled());
      fireEvent.click(search);
      await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledTimes(1));
      expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();

      await act(async () => refuse(error));

      // Nothing ran: the old draft can still come back.
      expect(toast).toBeInTheDocument();
      fireEvent.click(await within(toast).findByRole("button", { name: "Undo" }));
      await waitFor(() =>
        expect(api.putSearchDraft).toHaveBeenLastCalledWith({
          queries: ["react"],
          locations: ["US"],
          filters: { hideViewed: true, matchTiers: ["strong"], remote: true },
          sort: "posted",
        })
      );
    });

    /** The board's search the drafts below are compared with: words, Location, sort and a filter. */
    const BOARD = "from=board&q=react&where=AR&sort=posted&remote=true";

    it.each([
      [
        "only the sort (the filters the same)",
        makeDraft({ queries: ["react"], locations: ["AR"], filters: { remote: true }, sort: "match" }),
      ],
      [
        "only the Location",
        makeDraft({ queries: ["react"], locations: ["US"], filters: { remote: true }, sort: "posted" }),
      ],
      [
        "only the filters",
        makeDraft({ queries: ["react"], locations: ["AR"], filters: { titleIncludes: ["Lead"] }, sort: "posted" }),
      ],
    ])("offers Undo when the board replaced %s", async (_label, stored) => {
      api.getSearchDraft.mockResolvedValue(stored);
      renderView(BOARD);

      const toast = await carryOverToast();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
      expect(within(toast).getByRole("button", { name: "Undo" })).toBeInTheDocument();
    });

    it.each([
      [
        "a draft holding only a filter the board keeps (Hide viewed)",
        makeDraft({ queries: ["react"], locations: ["AR"], filters: { hideViewed: true }, sort: "posted" }),
        "from=board&q=react&where=AR&sort=posted",
      ],
      [
        "a draft whose default sort the board replaced",
        makeDraft({ queries: ["react"], locations: ["AR"], filters: { remote: true }, sort: "found" }),
        BOARD,
      ],
    ])("offers no Undo for %s", async (_label, stored, board) => {
      api.getSearchDraft.mockResolvedValue(stored);
      renderView(board);

      const toast = await carryOverToast();
      await waitFor(() => expect(mockCurrentSearch()).not.toContain("from=board"));
      expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    });
  });

  it("changes nothing without from=board", async () => {
    renderView("q=react&where=AR");
    await screen.findByRole("article", { name: "Engineer 1" });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, DRAFT_SAVE_DEBOUNCE_MS + 100));
    });
    expect(api.putSearchDraft).not.toHaveBeenCalled();
    expect(mockCurrentSearch()).toBe("q=react&where=AR");
    expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
  });

  it("only drops from=board when the board sent nothing: the draft's filters still seed the page", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft({ filters: { remote: true }, sort: "posted" }));
    renderView("from=board");

    await waitFor(() => expect(mockCurrentSearch()).toBe("sort=posted&remote=true"));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, DRAFT_SAVE_DEBOUNCE_MS + 100));
    });
    expect(api.putSearchDraft).not.toHaveBeenCalled();
    expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
  });
});
