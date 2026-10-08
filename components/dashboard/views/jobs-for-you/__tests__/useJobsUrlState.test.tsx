import { act, renderHook } from "@testing-library/react";
import { useJobsUrlState } from "../hooks/useJobsUrlState";

const PATH = "/dashboard/jobs-for-you";
const JOB_A = "0f8e9c1a-2b3c-4d5e-8f90-123456789abc";
const JOB_B = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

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
      `tab=searches&view=saved&sort=match&page=3&remote=true&sources=jsearch,fixture&tier=strong&job=${JOB_A}`
    );
    expect(result.current.state).toEqual({
      tab: "searches",
      view: "saved",
      sort: "match",
      page: 3,
      filters: { remote: true, sources: ["jsearch", "fixture"], matchTier: "strong" },
      age: "all",
      job: JOB_A,
    });

    const junk = setup("view=nope&sort=1&page=-4&job=not-a-uuid");
    expect(junk.result.current.state).toMatchObject({
      tab: "jobs",
      view: "all",
      sort: "found",
      page: 1,
      age: "default",
      job: null,
    });
  });

  it("replaces filter, sort and age changes, resets the page and keeps keys it does not own", () => {
    const { result, rerender } = setup("sort=posted&page=3&utm_source=mail");

    act(() => result.current.setFilters({ remote: true, salaryMin: 90000 }));
    expect(mockReplace).toHaveBeenLastCalledWith(
      `${PATH}?sort=posted&remote=true&salaryMin=90000&utm_source=mail`,
      { scroll: false }
    );
    rerender();

    act(() => result.current.setSort("match"));
    expect(mockReplace).toHaveBeenLastCalledWith(
      `${PATH}?sort=match&remote=true&salaryMin=90000&utm_source=mail`,
      { scroll: false }
    );
    rerender();

    act(() => result.current.setAge("all"));
    expect(mockReplace).toHaveBeenLastCalledWith(
      `${PATH}?sort=match&remote=true&salaryMin=90000&age=all&utm_source=mail`,
      { scroll: false }
    );
    expect(mockPush).not.toHaveBeenCalled();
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

  it("pushes a view change and resets the age to the view default and the page to 1", () => {
    const { result, rerender } = setup("age=fresh&page=4");

    act(() => result.current.setView("hidden"));
    expect(mockPush).toHaveBeenLastCalledWith(`${PATH}?view=hidden`, { scroll: false });
    rerender();
    expect(result.current.state).toMatchObject({ view: "hidden", age: "all", page: 1 });

    act(() => result.current.setAge("fresh"));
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
