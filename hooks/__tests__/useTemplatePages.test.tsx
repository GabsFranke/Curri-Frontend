import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { revalidateTemplateLists, useTemplatePages } from "../useTemplates";

// The module the hooks import (jest.setup mocks it), so a test can change the locale.
const nextIntl = jest.requireMock("next-intl");

const mockFetcher = jest.fn();
jest.mock("@/lib/swrFetchers", () => ({ swrFetcher: (...args: unknown[]) => mockFetcher(...args) }));

const item = (id: string) => ({ id, name: id });
/** A server with `total` templates t-1, t-2, ... in pages of the size asked for. */
const serve = (total: number) =>
  mockFetcher.mockImplementation(async (url: string) => {
    const params = new URL(url, "http://x").searchParams;
    const page = Number(params.get("page"));
    const limit = Number(params.get("limit"));
    const all = Array.from({ length: total }, (_, i) => item(`t-${i + 1}`));
    return { data: all.slice((page - 1) * limit, page * limit), total, page, totalPages: Math.max(1, Math.ceil(total / limit)) };
  });

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);
const urls = () => mockFetcher.mock.calls.map(([url]) => new URL(url as string, "http://x"));

beforeEach(() => mockFetcher.mockReset());
afterEach(() => jest.restoreAllMocks());

describe("useTemplatePages", () => {
  it("loads one page, then the next as asked, and stops at the last", async () => {
    serve(5);
    const { result } = renderHook(() => useTemplatePages({ limit: 2 }), { wrapper });

    await waitFor(() => expect(result.current.templates.map((template) => template.id)).toEqual(["t-1", "t-2"]));
    expect(result.current.hasMore).toBe(true);
    expect(urls().map((url) => url.searchParams.get("page"))).toEqual(["1"]);
    expect(urls()[0].pathname).toBe("/api/v1/templates");
    expect(urls()[0].searchParams.get("limit")).toBe("2");

    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.templates).toHaveLength(4));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.templates).toHaveLength(5));

    expect(result.current.hasMore).toBe(false);
    // A page is asked for once; the first is not asked again for the pages after it.
    expect(urls().map((url) => url.searchParams.get("page"))).toEqual(["1", "2", "3"]);
    act(() => result.current.loadMore());
    expect(mockFetcher).toHaveBeenCalledTimes(3);
  });

  it("asks for each page in the visitor's locale", async () => {
    jest.spyOn(nextIntl, "useLocale").mockReturnValue("es");
    serve(3);
    const { result } = renderHook(() => useTemplatePages({ limit: 2 }), { wrapper });

    await waitFor(() => expect(result.current.templates).toHaveLength(2));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.templates).toHaveLength(3));

    expect(urls().map((url) => url.searchParams.get("locale"))).toEqual(["es", "es"]);
  });

  it("sends the search as q and no group, and shows a template that moved between pages once", async () => {
    mockFetcher.mockImplementation(async (url: string) => {
      const page = Number(new URL(url, "http://x").searchParams.get("page"));
      return { data: page === 1 ? [item("a"), item("b")] : [item("b"), item("c")], total: 4, page, totalPages: 2 };
    });
    const { result } = renderHook(() => useTemplatePages({ q: "serif", limit: 2 }), { wrapper });

    await waitFor(() => expect(result.current.templates).toHaveLength(2));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.templates.map((template) => template.id)).toEqual(["a", "b", "c"]));
    expect(urls()[0].searchParams.get("q")).toBe("serif");
    expect(urls()[0].searchParams.has("group")).toBe(false);
  });

  it("sends nothing while disabled", () => {
    renderHook(() => useTemplatePages({}, false), { wrapper });

    expect(mockFetcher).not.toHaveBeenCalled();
  });

  it("keeps the pages it has when a later one fails, and loads it again on retry", async () => {
    serve(4);
    const { result } = renderHook(() => useTemplatePages({ limit: 2 }), { wrapper });
    await waitFor(() => expect(result.current.templates).toHaveLength(2));

    mockFetcher.mockRejectedValueOnce(new Error("offline"));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.templates).toHaveLength(2);
    expect(result.current.loadingMore).toBe(false);

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.templates).toHaveLength(4));
    expect(result.current.error).toBeUndefined();
  });

  it("is refreshed by revalidateTemplateLists, every page it holds", async () => {
    serve(4);
    const { result } = renderHook(() => useTemplatePages({ limit: 2 }), { wrapper });
    await waitFor(() => expect(result.current.templates).toHaveLength(2));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.templates).toHaveLength(4));
    mockFetcher.mockClear();

    // A template was deleted: the lists load again without it.
    mockFetcher.mockImplementation(async (url: string) => {
      const page = Number(new URL(url, "http://x").searchParams.get("page"));
      return { data: page === 1 ? [item("t-1")] : [item("t-4")], total: 2, page, totalPages: 2 };
    });
    await act(async () => {
      await revalidateTemplateLists();
    });

    await waitFor(() => expect(result.current.templates.map((template) => template.id)).toEqual(["t-1", "t-4"]));
    expect(urls().map((url) => url.searchParams.get("page")).sort()).toEqual(["1", "2"]);
  });
});
