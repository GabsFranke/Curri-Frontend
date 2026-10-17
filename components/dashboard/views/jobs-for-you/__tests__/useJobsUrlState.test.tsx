import { act, renderHook } from "@testing-library/react";
import type { JobSearchFilters } from "@/types/jobs.types";
import { useJobsUrlState } from "../hooks/useJobsUrlState";

const PATH = "/dashboard/jobs-for-you";
const JOB_A = "0f8e9c1a-2b3c-4d5e-8f90-123456789abc";
const JOB_B = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
/** The dashboard's carry-over keys from the job board. */
const DROPPED_KEYS = ["from", "q", "where"];

let mockSearch = "";
const followUrl = (href: string) => {
  mockSearch = href.includes("?") ? href.slice(href.indexOf("?") + 1) : "";
};
const mockPush = jest.fn(followUrl);
const mockReplace = jest.fn(followUrl);
const mockBack = jest.fn();

jest.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/jobs-for-you",
  useSearchParams: () => new URLSearchParams(mockSearch),
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack, prefetch: jest.fn() }),
}));

const setup = (search = "") => {
  mockSearch = search;
  return renderHook(() => useJobsUrlState());
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe("useJobsUrlState", () => {
  it("reads the state from the query string, with defaults for missing and junk values", () => {
    const { result } = setup(
      `tab=searches&view=saved&sort=match&page=3&remote=true&match=strong&notTitle=Senior&notTitle=Lead&job=${JOB_A}`
    );
    expect(result.current.state).toEqual({
      tab: "searches",
      view: "saved",
      sort: "match",
      page: 3,
      filters: { remote: true, matchTiers: ["strong"], titleExcludes: ["Senior", "Lead"] },
      job: JOB_A,
    });

    const junk = setup("view=nope&sort=1&page=-4&job=not-a-uuid&sources=jsearch&tier=strong&age=all");
    expect(junk.result.current.state).toEqual({
      tab: "jobs",
      view: "all",
      sort: "found",
      page: 1,
      filters: {},
      job: null,
    });
  });

  it("replaces filter and sort changes, resets the page and keeps keys it does not own", () => {
    const { result, rerender } = setup("sort=posted&page=3&utm_source=mail");

    act(() => result.current.setFilters({ remote: true, salaryMin: 90000, titleExcludes: ["Senior", "Lead"] }));
    expect(mockReplace).toHaveBeenLastCalledWith(
      `${PATH}?sort=posted&remote=true&salaryMin=90000&notTitle=Senior&notTitle=Lead&utm_source=mail`,
      { scroll: false }
    );
    rerender();

    act(() => result.current.setSort("match"));
    expect(mockReplace).toHaveBeenLastCalledWith(
      `${PATH}?sort=match&remote=true&salaryMin=90000&notTitle=Senior&notTitle=Lead&utm_source=mail`,
      { scroll: false }
    );
    rerender();

    // Every occurrence of a repeated key is replaced.
    act(() => result.current.setFilters({ remote: true, titleExcludes: ["Staff"] }));
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?sort=match&remote=true&notTitle=Staff&utm_source=mail`, {
      scroll: false,
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("drops the old v2 keys on the next write", () => {
    const { result } = setup("age=fresh&tier=strong&sources=jsearch&ref=x");
    act(() => result.current.setSort("posted"));
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?sort=posted&ref=x`, { scroll: false });
  });

  it("drops the keys it is told to drop on every write, and keeps the others", () => {
    mockSearch = "from=board&q=react&where=AR&ref=x";
    const { result } = renderHook(() => useJobsUrlState({ dropKeys: DROPPED_KEYS }));

    // Two writes before the URL updates: both build on the URL that still has them.
    act(() => {
      result.current.openJob(JOB_A);
      result.current.setSort("posted");
    });
    expect(mockPush).toHaveBeenLastCalledWith(`${PATH}?job=${JOB_A}&ref=x`, { scroll: false });
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?sort=posted&job=${JOB_A}&ref=x`, { scroll: false });
  });

  it("does not navigate when nothing changes", () => {
    const { result } = setup("sort=match");
    act(() => {
      result.current.setSort("match");
      result.current.setFilters({});
      result.current.setView("all");
      result.current.setPage(1);
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("builds on calls made before the URL updates", () => {
    const { result } = setup("page=2");
    act(() => {
      result.current.setFilters({ remote: false });
      result.current.setSort("posted");
    });
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?sort=posted&remote=false`, {
      scroll: false,
    });
  });

  it("applies filter updaters to the latest filters, so two removals before the URL updates both stick", () => {
    const { result } = setup("notTitle=Senior&notTitle=Lead&notTitle=SAP&remote=true");
    const without = (term: string) => (current: JobSearchFilters): JobSearchFilters => ({
      ...current,
      titleExcludes: (current.titleExcludes ?? []).filter((item) => item !== term),
    });
    act(() => {
      result.current.setFilters(without("Senior"));
      result.current.setFilters(without("SAP"));
    });
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?remote=true&notTitle=Lead`, { scroll: false });
  });

  it("tells the filters and sort its own writes set from those a navigation brought", () => {
    const { result, rerender } = setup("remote=true");
    expect(result.current.isOwnFiltersChange()).toBe(false);

    act(() => result.current.setFilters({}));
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(true);

    // Back to the filtered entry, then a link to the bare page: neither is a write of the hook.
    mockSearch = "remote=true";
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(false);
    mockSearch = "";
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(false);

    // Two writes before the URL updates, which shows them one at a time: both are its own.
    act(() => {
      result.current.setFilters({ remote: true, hideStale: true });
      result.current.setFilters({ remote: true });
    });
    mockSearch = "remote=true&hideStale=1";
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(true);
    mockSearch = "remote=true";
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(true);

    // The drawer it opened and closed with Back: the filters are still the ones it set.
    act(() => result.current.openJob(JOB_A));
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(true);
    act(() => result.current.closeJob());
    expect(mockBack).toHaveBeenCalledTimes(1);
    mockSearch = "remote=true";
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(true);
  });

  it("keeps the filters a navigation brought through its writes of the job, tab, page or view alone", () => {
    const { result, rerender } = setup("");

    act(() => result.current.openJob(JOB_A));
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(false);
    act(() => result.current.closeJob());
    mockSearch = "";
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(false);

    act(() => result.current.setTab("searches"));
    rerender();
    act(() => result.current.setPage(2));
    rerender();
    act(() => result.current.setView("hidden"));
    rerender();
    expect(mockSearch).toBe("tab=searches&view=hidden");
    expect(result.current.isOwnFiltersChange()).toBe(false);

    // The sort counts with the filters: set back to the default by a write, they are the hook's.
    act(() => result.current.setSort("posted"));
    rerender();
    act(() => result.current.setSort("found"));
    rerender();
    expect(mockSearch).toBe("tab=searches&view=hidden");
    expect(result.current.isOwnFiltersChange()).toBe(true);
  });

  it("forgets a write that a navigation cancelled, so a later navigation to the same state is not its own", () => {
    const { result, rerender } = setup("remote=true");

    // Clear all, whose replace never lands: Back, pressed before it does, cancels it.
    mockReplace.mockImplementationOnce(() => undefined);
    act(() => result.current.setFilters({}));
    mockSearch = "hideStale=1";
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(false);

    // Later the nav links to the bare page: the state Clear all would have shown.
    mockSearch = "";
    rerender();
    expect(result.current.isOwnFiltersChange()).toBe(false);
  });

  it("pushes a view change, keeps the filters and resets the page to 1", () => {
    const { result, rerender } = setup("posted=week&page=4");

    act(() => result.current.setView("hidden"));
    expect(mockPush).toHaveBeenLastCalledWith(`${PATH}?view=hidden&posted=week`, { scroll: false });
    rerender();
    expect(result.current.state).toMatchObject({ view: "hidden", filters: { datePosted: "week" }, page: 1 });

    act(() => result.current.setFilters({}));
    rerender();
    act(() => result.current.setView("all"));
    // Back to the defaults: the bare pathname, never `${PATH}?`.
    expect(mockPush).toHaveBeenLastCalledWith(PATH, { scroll: false });
  });

  it("pushes page and tab changes and clamps the page to 1..50", () => {
    const { result, rerender } = setup("");

    act(() => result.current.setPage(99));
    expect(mockPush).toHaveBeenLastCalledWith(`${PATH}?page=50`, { scroll: false });
    rerender();

    act(() => result.current.setTab("searches"));
    expect(mockPush).toHaveBeenLastCalledWith(`${PATH}?tab=searches&page=50`, { scroll: false });
  });

  it("goes back when closing a drawer opened in this mount", () => {
    const { result, rerender } = setup("view=saved");

    act(() => result.current.openJob(JOB_A));
    expect(mockPush).toHaveBeenLastCalledWith(`${PATH}?view=saved&job=${JOB_A}`, {
      scroll: false,
    });
    rerender();
    expect(result.current.state.job).toBe(JOB_A);

    // Switching jobs keeps one history entry for the drawer.
    act(() => result.current.openJob(JOB_B));
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?view=saved&job=${JOB_B}`, {
      scroll: false,
    });
    rerender();

    act(() => result.current.closeJob());
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("replaces the entry without the job when the drawer came from the URL", () => {
    const { result } = setup(`sort=posted&job=${JOB_A}`);

    act(() => result.current.closeJob());
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?sort=posted`, { scroll: false });
  });

  it("closes the drawer late only while it still shows that job, from the URL as it is then", () => {
    const { result, rerender } = setup(`job=${JOB_A}`);
    // Taken when the user pressed, called after a request.
    const closeLater = result.current.closeJobIfShowing;

    // A filter changed meanwhile: the close keeps it.
    mockSearch = `remote=true&job=${JOB_A}`;
    rerender();
    act(() => closeLater(JOB_A));
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?remote=true`, { scroll: false });
    rerender();

    // Already closed, then a filter changed: nothing to do.
    mockReplace.mockClear();
    mockSearch = "sort=posted";
    rerender();
    act(() => closeLater(JOB_A));
    // Another job open: it stays.
    mockSearch = `sort=posted&job=${JOB_B}`;
    rerender();
    act(() => closeLater(JOB_A));
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
    expect(result.current.closeJobIfShowing).toBe(closeLater);
  });

  it("replaces the drawer's job only while it shows the job the move starts from", () => {
    const JOB_C = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
    const { result, rerender } = setup("sort=posted");
    act(() => result.current.openJob(JOB_A));
    rerender();
    expect(mockPush).toHaveBeenCalledTimes(1);

    let moved = false;
    act(() => {
      moved = result.current.replaceJobIfShowing(JOB_A, JOB_B);
    });
    expect(moved).toBe(true);
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?sort=posted&job=${JOB_B}`, { scroll: false });
    // A second move before the URL shows the first builds on it.
    act(() => {
      moved = result.current.replaceJobIfShowing(JOB_B, JOB_C);
    });
    expect(moved).toBe(true);
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?sort=posted&job=${JOB_C}`, { scroll: false });
    rerender();

    // From a job the drawer no longer shows: nothing.
    mockReplace.mockClear();
    act(() => {
      moved = result.current.replaceJobIfShowing(JOB_A, JOB_B);
    });
    expect(moved).toBe(false);
    expect(mockReplace).not.toHaveBeenCalled();

    // Closed meanwhile (a move that comes late, e.g. after more jobs loaded): the drawer never opens again.
    act(() => result.current.closeJob());
    act(() => {
      moved = result.current.replaceJobIfShowing(JOB_C, JOB_A);
    });
    expect(moved).toBe(false);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  // The back path of a late close; the layout effect's timing is not covered here.
  it("goes back once when the drawer it closes late was opened here", () => {
    const { result, rerender } = setup("");
    act(() => result.current.openJob(JOB_A));
    rerender();

    act(() => result.current.closeJobIfShowing(JOB_A));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("replaces instead of going back after the browser already closed the drawer", () => {
    const { result, rerender } = setup("");

    act(() => result.current.openJob(JOB_A));
    rerender();
    // Browser back closes the drawer, then a shared link reopens it.
    mockSearch = "";
    rerender();
    mockSearch = `job=${JOB_A}`;
    rerender();

    act(() => result.current.closeJob());
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenLastCalledWith(PATH, { scroll: false });
  });
});

describe("useJobsUrlState: shallow mode and extra keys", () => {
  let pushState: jest.SpyInstance;
  let replaceState: jest.SpyInstance;

  beforeEach(() => {
    // The history writes move the URL the mocked useSearchParams reads, as Next does for them.
    pushState = jest
      .spyOn(window.history, "pushState")
      .mockImplementation((_data, _unused, url) => followUrl(String(url)));
    replaceState = jest
      .spyOn(window.history, "replaceState")
      .mockImplementation((_data, _unused, url) => followUrl(String(url)));
  });

  afterEach(() => {
    pushState.mockRestore();
    replaceState.mockRestore();
  });

  const setupWith = (search: string, options: Parameters<typeof useJobsUrlState>[0]) => {
    mockSearch = search;
    return renderHook(() => useJobsUrlState(options));
  };

  it("writes the history in shallow mode, never through the router", () => {
    const { result, rerender } = setupWith("utm_source=mail", { shallow: true });

    act(() => result.current.setSort("posted"));
    expect(replaceState).toHaveBeenLastCalledWith(null, "", `${PATH}?sort=posted&utm_source=mail`);
    rerender();

    act(() => result.current.setPage(2));
    expect(pushState).toHaveBeenLastCalledWith(null, "", `${PATH}?sort=posted&page=2&utm_source=mail`);
    rerender();

    act(() => result.current.openJob(JOB_A));
    expect(pushState).toHaveBeenLastCalledWith(null, "", `${PATH}?sort=posted&page=2&job=${JOB_A}&utm_source=mail`);
    rerender();
    expect(result.current.state).toMatchObject({ sort: "posted", page: 2, job: JOB_A });

    expect(mockPush).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("replaces the history entry for a move of the drawer in shallow mode", () => {
    const { result, rerender } = setupWith("", { shallow: true });
    act(() => result.current.openJob(JOB_A));
    rerender();
    expect(pushState).toHaveBeenCalledTimes(1);

    let moved = false;
    act(() => {
      moved = result.current.replaceJobIfShowing(JOB_A, JOB_B);
    });
    expect(moved).toBe(true);
    expect(replaceState).toHaveBeenLastCalledWith(null, "", `${PATH}?job=${JOB_B}`);
    expect(pushState).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("reads and writes the extra keys, resetting the page, and later writes keep them", () => {
    const { result, rerender } = setupWith("sort=posted&page=3&q=react&utm_source=mail", {
      extraKeys: ["q", "where"],
    });
    expect(result.current.extra).toEqual({ q: ["react"], where: [] });

    act(() => result.current.setExtra({ q: ["react", "go"], where: ["AR,BR"] }));
    expect(mockPush).toHaveBeenLastCalledWith(`${PATH}?sort=posted&q=react&q=go&where=AR,BR&utm_source=mail`, {
      scroll: false,
    });
    // Before the URL shows it, a sort change builds on it.
    act(() => result.current.setSort("match"));
    expect(mockReplace).toHaveBeenLastCalledWith(`${PATH}?sort=match&q=react&q=go&where=AR,BR&utm_source=mail`, {
      scroll: false,
    });
    rerender();
    expect(result.current.extra).toEqual({ q: ["react", "go"], where: ["AR,BR"] });

    act(() => result.current.setFilters({ remote: true }));
    expect(mockReplace).toHaveBeenLastCalledWith(
      `${PATH}?sort=match&remote=true&q=react&q=go&where=AR,BR&utm_source=mail`,
      { scroll: false }
    );
    rerender();

    // The same words again on page 1: nothing to write.
    mockPush.mockClear();
    act(() => result.current.setExtra({ q: ["react", "go"] }));
    expect(mockPush).not.toHaveBeenCalled();
  });
});
