import React from "react";
import { act, renderHook } from "@testing-library/react";
import { SWRConfig, useSWRConfig } from "swr";
import { useComposedTemplate } from "../useComposedTemplate";

const mockFetch = jest.fn();

jest.mock("@/lib/swrFetchers", () => ({
  swrFetcher: (...args: unknown[]) => mockFetch(...args),
}));

interface Waiting {
  url: string;
  resolve: (html: string) => void;
  reject: (error: Error) => void;
}

/** Every fetch waits for the test to answer it. */
const waiting: Waiting[] = [];

const composed = (html: string) => ({ html, css: "", variables: {}, metadata: {} });

const keyOf = (id: string) => `/api/v1/templates/${id}/compose`;

const answer = (index: number, html: string) =>
  act(async () => {
    waiting[index].resolve(html);
  });

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

const setup = (id: string | null) =>
  renderHook(
    ({ id: templateId }: { id: string | null }) => ({
      ...useComposedTemplate(templateId),
      // The app's mutate(key, ...), bound to this test's cache
      globalMutate: useSWRConfig().mutate,
    }),
    { initialProps: { id }, wrapper }
  );

describe("useComposedTemplate", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    waiting.length = 0;
    mockFetch.mockImplementation(
      (url: string) =>
        new Promise((resolve, reject) => {
          waiting.push({ url, resolve: (html) => resolve(composed(html)), reject });
        })
    );
  });

  it("has nothing for another template while it loads: not the previous template's data", async () => {
    const { result, rerender } = setup("a");
    await answer(0, "<p>A</p>");
    expect(result.current.composedTemplate?.html).toBe("<p>A</p>");
    expect(result.current.isLoading).toBe(false);

    rerender({ id: "b" });
    // Already in the first pass after the change, before SWR has started loading
    expect(result.current.composedTemplate).toBeNull();
    expect(result.current.isLoading).toBe(true);
    expect(waiting[1].url).toBe(keyOf("b"));

    await answer(1, "<p>B</p>");
    expect(result.current.composedTemplate?.html).toBe("<p>B</p>");
    expect(result.current.isLoading).toBe(false);
  });

  it("has a template it loaded before at once, while it revalidates", async () => {
    const { result, rerender } = setup("a");
    await answer(0, "<p>A</p>");
    rerender({ id: "b" });
    await answer(1, "<p>B</p>");

    rerender({ id: "a" });
    expect(result.current.composedTemplate?.html).toBe("<p>A</p>");
    expect(result.current.isLoading).toBe(false);
  });

  it("keeps the data of the same template while it revalidates", async () => {
    const { result } = setup("a");
    await answer(0, "<p>A</p>");

    act(() => {
      void result.current.mutate();
    });
    expect(result.current.composedTemplate?.html).toBe("<p>A</p>");
    expect(result.current.isLoading).toBe(false);

    await answer(1, "<p>A2</p>");
    expect(result.current.composedTemplate?.html).toBe("<p>A2</p>");
  });

  it("keeps the data of the same template when Curri writes it: the cache is emptied, then revalidated", async () => {
    const { result } = setup("a");
    await answer(0, "<p>A</p>");

    // What the TEMPLATE_UPDATED action does
    act(() => {
      void result.current.globalMutate(keyOf("a"), undefined, { revalidate: true });
    });
    expect(result.current.composedTemplate?.html).toBe("<p>A</p>");
    expect(result.current.isLoading).toBe(false);

    await answer(1, "<p>A written by Curri</p>");
    expect(result.current.composedTemplate?.html).toBe("<p>A written by Curri</p>");
  });

  it("is not loading, with nothing, when the new template fails to load", async () => {
    const { result, rerender } = setup("a");
    await answer(0, "<p>A</p>");

    rerender({ id: "b" });
    await act(async () => {
      waiting[1].reject(new Error("Not found"));
    });
    expect(result.current.composedTemplate).toBeNull();
    expect(result.current.error).toBeTruthy();
    expect(result.current.isLoading).toBe(false);
  });

  it("has nothing, and is not loading, without a template id", () => {
    const { result } = setup(null);
    expect(result.current).toMatchObject({ composedTemplate: null, isLoading: false });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
