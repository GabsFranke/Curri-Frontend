import { act, renderHook } from "@testing-library/react";
import { pickerState, resetPickerState } from "../pickerHooks.harness";
import { useTemplatePicker } from "../useTemplatePicker";

const mockFetched: { template: unknown; error: unknown } = { template: null, error: undefined };

jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("../pickerHooks.harness").pickerHooksMock() }));
jest.mock("@/hooks/useTemplateData", () => ({ useTemplateData: () => mockFetched }));

const t = (id: string, extra: object = {}) => ({ id, name: `Template ${id}`, ...extra });
const ids = (list: Array<{ id: string }>) => list.map((template) => template.id);

beforeEach(() => {
  jest.useFakeTimers();
  resetPickerState();
  mockFetched.template = null;
  mockFetched.error = undefined;
});
afterEach(() => jest.useRealTimers());

describe("useTemplatePicker", () => {
  it("lists the most used first, then the other templates without them", () => {
    pickerState.mostUsed = [t("m-1", { cv_count: 3 }), t("m-2", { cv_count: 1 })];
    pickerState.pages = [t("a"), t("m-2"), t("b"), t("m-1"), t("c")];
    const { result } = renderHook(() => useTemplatePicker(null));

    expect(ids(result.current.templates)).toEqual(["m-1", "m-2", "a", "b", "c"]);
    expect(ids(result.current.mostUsed)).toEqual(["m-1", "m-2"]);
    expect(ids(result.current.more)).toEqual(["a", "b", "c"]);
    expect(result.current.sections).toBe(true);
    expect(result.current.cvCounts).toEqual({ "m-1": 3, "m-2": 1 });
  });

  it("has no sections while the user has no most used templates", () => {
    pickerState.pages = [t("a"), t("b")];
    const { result } = renderHook(() => useTemplatePicker(null));

    expect(ids(result.current.templates)).toEqual(["a", "b"]);
    expect(result.current.sections).toBe(false);
  });

  it("treats a failed most used request as empty, and still works", () => {
    pickerState.mostUsedError = new Error("down");
    pickerState.pages = [t("a"), t("b")];
    const { result } = renderHook(() => useTemplatePicker(null));

    expect(result.current.sections).toBe(false);
    expect(result.current.error).toBeUndefined();
    expect(ids(result.current.templates)).toEqual(["a", "b"]);
  });

  it("holds loading until both the most used and the first page arrived, and the default is the most used template", () => {
    pickerState.mostUsedLoading = true;
    pickerState.pages = [t("a")];
    const { result, rerender } = renderHook(() => useTemplatePicker(null));
    expect(result.current.isLoading).toBe(true);

    pickerState.mostUsedLoading = false;
    pickerState.mostUsed = [t("m-1", { cv_count: 2 })];
    rerender();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.defaultId).toBe("m-1");
  });

  it("starts from the first page's first template when nothing is most used", () => {
    pickerState.pages = [t("a"), t("b")];
    const { result } = renderHook(() => useTemplatePicker(null));
    expect(result.current.defaultId).toBe("a");
  });

  it("reports the first page failing when nothing is shown", () => {
    pickerState.pagesError = new Error("down");
    const { result } = renderHook(() => useTemplatePicker(null));

    expect(result.current.error).toBeTruthy();
    expect(result.current.pageFailed).toBe(true);
  });

  it("sends the search after 300 ms, shows only what it finds and no sections, and brings the sections back when it is cleared", () => {
    pickerState.mostUsed = [t("m-1", { cv_count: 2 })];
    pickerState.pages = [t("a"), t("b")];
    pickerState.searches = { serif: [t("s-1"), t("m-1")] };
    const { result } = renderHook(() => useTemplatePicker(null));

    act(() => result.current.setQuery(" serif "));
    act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(pickerState.pageCalls.some((call) => call.q === "serif")).toBe(false);
    expect(ids(result.current.templates)).toEqual(["m-1", "a", "b"]);

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(pickerState.pageCalls.at(-1)).toEqual({ q: "serif", limit: 24 });
    expect(ids(result.current.templates)).toEqual(["s-1", "m-1"]);
    expect(result.current.sections).toBe(false);
    expect(result.current.cvCounts).toEqual({});
    // The picker keeps its default while the search shows other templates, and never goes back to loading.
    expect(result.current.defaultId).toBe("m-1");
    expect(result.current.isLoading).toBe(false);

    act(() => result.current.setQuery(""));
    expect(ids(result.current.templates)).toEqual(["m-1", "a", "b"]);
    expect(result.current.sections).toBe(true);
  });

  it("shows a chosen template that is on no loaded page first, fetched by its id, and keeps it there while the choice moves", () => {
    pickerState.mostUsed = [t("m-1", { cv_count: 2 })];
    pickerState.pages = [t("a"), t("b")];
    mockFetched.template = t("z");
    const { result, rerender } = renderHook(({ id }) => useTemplatePicker(id), { initialProps: { id: "z" } });
    expect(ids(result.current.templates)).toEqual(["z", "m-1", "a", "b"]);

    rerender({ id: "a" });
    expect(ids(result.current.templates)).toEqual(["z", "m-1", "a", "b"]);
  });

  it("does not pin a chosen template that is in most used or on a page, and does not pin during a search", () => {
    pickerState.mostUsed = [t("m-1", { cv_count: 2 })];
    pickerState.pages = [t("a")];
    pickerState.searches = { x: [t("s-1")] };
    mockFetched.template = t("z");
    const { result, rerender } = renderHook(({ id }) => useTemplatePicker(id), { initialProps: { id: "m-1" } });
    expect(ids(result.current.templates)).toEqual(["m-1", "a"]);
    rerender({ id: "a" });
    expect(ids(result.current.templates)).toEqual(["m-1", "a"]);

    act(() => result.current.setQuery("x"));
    act(() => {
      jest.advanceTimersByTime(300);
    });
    rerender({ id: "s-1" });
    expect(ids(result.current.templates)).toEqual(["s-1"]);
  });

  it("flags a chosen template that cannot be read", () => {
    pickerState.pages = [t("a")];
    mockFetched.error = new Error("not found");
    const { result } = renderHook(() => useTemplatePicker("gone"));

    expect(result.current.chosenFailed).toBe(true);
  });

  it("refreshes both lists and the pages' retry asks again", () => {
    pickerState.pages = [t("a")];
    const { result } = renderHook(() => useTemplatePicker(null));

    act(() => result.current.mutate());
    expect(pickerState.retry).toHaveBeenCalledTimes(1);
    expect(pickerState.refreshMostUsed).toHaveBeenCalledTimes(1);
  });
});
