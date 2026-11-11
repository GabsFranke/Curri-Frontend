import { act, renderHook } from "@testing-library/react";
import { listLengths, useRenderedHtml } from "../useRenderedHtml";
import { ApiError } from "@/lib/api/client";

const mockRender = jest.fn();
const mockShowSnackbar = jest.fn();

jest.mock("@/lib/api/templates", () => ({
  renderTemplate: (...args: unknown[]) => mockRender(...args),
}));
jest.mock("@/hooks/useSnackbar", () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));

interface Deferred {
  resolve: (html: string) => void;
  reject: (error: unknown) => void;
}

/** Every render call waits for the test to answer it. */
const deferred: Deferred[] = [];

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  deferred.length = 0;
  mockRender.mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        deferred.push({ resolve: (html) => resolve({ data: { html } }), reject });
      })
  );
});

afterEach(() => {
  jest.useRealTimers();
});

const tick = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

const answer = (index: number, html: string) =>
  act(async () => {
    deferred[index].resolve(html);
  });

const fail = (index: number, error: unknown) =>
  act(async () => {
    deferred[index].reject(error);
  });

/** An error as the axios interceptor builds it from the backend's wrapped body. */
const wireError = (status: number, message: unknown) =>
  new ApiError(typeof message === "object" && message !== null && !Array.isArray(message) ? (message as { message: string }).message : (message as string), status, {
    statusCode: status,
    timestamp: "2026-11-04T10:00:00.000Z",
    path: "/api/v1/templates/tpl-1/render",
    message,
  } as never);

/** What Nest's HttpException puts on the wire: the exception's own response, `{ statusCode, message, error }`, under `message`. */
const httpError = (status: number, message: string | string[], error: string) =>
  wireError(status, { statusCode: status, message, error });

const templateError = (message: string) =>
  wireError(422, { message, code: "TEMPLATE_RENDER_FAILED" });

type Props = { id: string | null; data: Record<string, unknown> | null; key: string | number };

const setup = (initial: Props = { id: "tpl-1", data: { n: 1 }, key: 1 }) =>
  renderHook((props: Props) => useRenderedHtml(props.id, props.data, props.key), {
    initialProps: initial,
  });

describe("useRenderedHtml", () => {
  it("sends the first request at once, with the data and no page yet", () => {
    const { result } = setup();

    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(mockRender).toHaveBeenCalledWith("tpl-1", { n: 1 }, undefined, undefined, undefined, undefined);
    expect(result.current).toMatchObject({ html: "", error: null, isRendering: true });
  });

  it("sends the CV's id as the third argument so the server prints that CV's photo", () => {
    renderHook(() => useRenderedHtml("tpl-1", { n: 1 }, 1, "cv-1"));

    expect(mockRender).toHaveBeenCalledWith("tpl-1", { n: 1 }, "cv-1", undefined, undefined, undefined);
  });

  it("sends nothing without a template", () => {
    setup({ id: null, data: { n: 1 }, key: 1 });
    expect(mockRender).not.toHaveBeenCalled();
  });

  it("passes no data when it is null, so the server uses its sample CV", () => {
    setup({ id: "tpl-1", data: null, key: 1 });
    expect(mockRender).toHaveBeenCalledWith("tpl-1", undefined, undefined, undefined, undefined, undefined);
  });

  it("sends the sample it is given, as the fourth argument", () => {
    const sample = { persona: "maya-chen", section_order: ["skills"] };
    renderHook(() => useRenderedHtml("tpl-1", null, 1, undefined, sample));

    expect(mockRender).toHaveBeenCalledWith("tpl-1", undefined, undefined, sample, undefined, undefined);
  });

  it("sends the style variables it is given, as the fifth argument, read when the request goes out", async () => {
    const first = { primary: "#111111" } as never;
    const second = { primary: "#222222" } as never;
    const { rerender } = renderHook(
      (props: { styles: never; key: number }) =>
        useRenderedHtml("tpl-1", null, props.key, undefined, undefined, props.styles),
      { initialProps: { styles: first, key: 1 } }
    );
    expect(mockRender).toHaveBeenLastCalledWith("tpl-1", undefined, undefined, undefined, first, undefined);

    // New styles with the same key send nothing; the next render carries the latest ones.
    rerender({ styles: second, key: 1 });
    await tick(1000);
    expect(mockRender).toHaveBeenCalledTimes(1);
    await answer(0, "<p>a</p>");

    rerender({ styles: second, key: 2 });
    await tick(100);
    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender).toHaveBeenLastCalledWith("tpl-1", undefined, undefined, undefined, second, undefined);
  });

  it("merges a burst of changes into one request after the debounce", async () => {
    const { result, rerender } = setup();
    await answer(0, "<p>one</p>");
    expect(result.current.html).toBe("<p>one</p>");

    rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
    await tick(50);
    rerender({ id: "tpl-1", data: { n: 3 }, key: 3 });
    await tick(50);
    rerender({ id: "tpl-1", data: { n: 4 }, key: 4 });
    await tick(99);
    expect(mockRender).toHaveBeenCalledTimes(1);

    await tick(1);
    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender).toHaveBeenLastCalledWith("tpl-1", { n: 4 }, undefined, undefined, undefined, undefined);
  });

  it("keeps one request in flight and sends exactly one more with the latest data", async () => {
    const { result, rerender } = setup();

    rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
    await tick(100);
    rerender({ id: "tpl-1", data: { n: 3 }, key: 3 });
    await tick(100);
    expect(mockRender).toHaveBeenCalledTimes(1);

    await answer(0, "<p>old</p>");
    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender).toHaveBeenLastCalledWith("tpl-1", { n: 3 }, undefined, undefined, undefined, undefined);
    // The first answer is already old: it never reaches the page
    expect(result.current.html).toBe("");

    await tick(500);
    expect(mockRender).toHaveBeenCalledTimes(2);
    await answer(1, "<p>new</p>");
    expect(result.current.html).toBe("<p>new</p>");
    expect(result.current.isRendering).toBe(false);
  });

  it("never lets a stale response replace newer HTML", async () => {
    const { result, rerender } = setup();
    await answer(0, "<p>first</p>");

    rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
    await tick(100);
    rerender({ id: "tpl-1", data: { n: 3 }, key: 3 });
    await tick(100);
    await answer(1, "<p>stale</p>");
    expect(result.current.html).toBe("<p>first</p>");

    await answer(2, "<p>latest</p>");
    expect(result.current.html).toBe("<p>latest</p>");
  });

  it("sends nothing for a new data object with the same render key", async () => {
    const { rerender } = setup();
    await answer(0, "<p>one</p>");

    rerender({ id: "tpl-1", data: { n: 2 }, key: 1 });
    rerender({ id: "tpl-1", data: { n: 3 }, key: 1 });
    await tick(1000);

    expect(mockRender).toHaveBeenCalledTimes(1);
  });

  it("keeps the last page while the next one loads", async () => {
    const { result, rerender } = setup();
    await answer(0, "<p>one</p>");

    rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
    await tick(100);
    expect(result.current.html).toBe("<p>one</p>");
    expect(result.current.isRendering).toBe(true);
  });

  it("shows the server's message on a 422 and clears it on the next success", async () => {
    const { result, rerender } = setup();
    await answer(0, "<p>one</p>");

    rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
    await tick(100);
    await fail(1, templateError('Template rendering error: Missing helper: "nope"'));
    expect(result.current.error).toBe('Template rendering error: Missing helper: "nope"');
    expect(result.current.html).toBe("<p>one</p>");
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    rerender({ id: "tpl-1", data: { n: 3 }, key: 3 });
    await tick(100);
    await answer(2, "<p>three</p>");
    expect(result.current.error).toBeNull();
    expect(result.current.html).toBe("<p>three</p>");
  });

  it.each([
    ["a 400 with a list of messages", httpError(400, ["data must be an object", "data is required"], "Bad Request")],
    ["a 400 with a message", httpError(400, "Bad request", "Bad Request")],
    ["a 403", httpError(403, "Forbidden", "Forbidden")],
    ["a 404", httpError(404, "Template not found", "Not Found")],
    ["a 422 that is not a template failure", wireError(422, { message: "Unprocessable", code: "SOMETHING_ELSE" })],
    ["a 500", wireError(500, "Internal server error")],
  ])("does not blame the template for %s", async (_name, failure) => {
    const { result, rerender } = setup();
    await answer(0, "<p>one</p>");

    rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
    await tick(100);
    await fail(1, failure);

    expect(result.current.error).toBeNull();
    expect(result.current.html).toBe("<p>one</p>");
    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
  });

  it("keeps the page, sets no error and shows a snackbar when the network fails", async () => {
    const { result, rerender } = setup();
    await answer(0, "<p>one</p>");

    rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
    await tick(100);
    await fail(1, new ApiError("Network Error", 0));

    expect(result.current.html).toBe("<p>one</p>");
    expect(result.current.error).toBeNull();
    expect(result.current.isRendering).toBe(false);
    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith(expect.any(String), "error");

    // No retry loop
    await tick(5000);
    expect(mockRender).toHaveBeenCalledTimes(2);
  });

  it("sets an error when it fails and there is no page yet", async () => {
    const { result } = setup();
    await fail(0, new ApiError("Server error", 500));

    expect(result.current.html).toBe("");
    expect(result.current.error).toBe("The preview could not load. Try again.");
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    await tick(5000);
    expect(mockRender).toHaveBeenCalledTimes(1);
  });

  it("ignores a late response after unmount and cancels the debounce timer", async () => {
    const { result, rerender, unmount } = setup();
    await answer(0, "<p>one</p>");
    rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
    unmount();
    await tick(1000);
    expect(mockRender).toHaveBeenCalledTimes(1);

    const second = setup();
    await act(async () => {
      second.unmount();
      deferred[1].resolve("<p>late</p>");
    });
    expect(second.result.current.html).toBe("");
    expect(result.current.html).toBe("<p>one</p>");
  });

  it("ignores a late response of the old template after the template changes", async () => {
    const { result, rerender } = setup();

    rerender({ id: "tpl-2", data: { n: 1 }, key: 1 });
    // The new template renders at once, without waiting for the old request
    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender).toHaveBeenLastCalledWith("tpl-2", { n: 1 }, undefined, undefined, undefined, undefined);

    await answer(0, "<p>old template</p>");
    expect(result.current.html).toBe("");

    await answer(1, "<p>new template</p>");
    expect(result.current.html).toBe("<p>new template</p>");
  });

  describe("retry after a failure", () => {
    const focus = () => act(async () => void window.dispatchEvent(new Event("focus")));
    const online = () => act(async () => void window.dispatchEvent(new Event("online")));

    it("asks again once on focus and once on online, and stops when one succeeds", async () => {
      const { result } = setup();
      await fail(0, new ApiError("Server error", 500));
      expect(result.current.error).toBe("The preview could not load. Try again.");

      await focus();
      expect(mockRender).toHaveBeenCalledTimes(2);
      // One attempt per event: it fails again, nothing loops
      await fail(1, new ApiError("Network Error", 503));
      await tick(5000);
      expect(mockRender).toHaveBeenCalledTimes(2);

      await online();
      expect(mockRender).toHaveBeenCalledTimes(3);
      await answer(2, "<p>back</p>");
      expect(result.current.html).toBe("<p>back</p>");
      expect(result.current.error).toBeNull();

      await focus();
      await online();
      expect(mockRender).toHaveBeenCalledTimes(3);
    });

    it("does not ask twice while an attempt is in flight", async () => {
      setup();
      await fail(0, new ApiError("Server error", 500));
      await focus();
      await focus();
      await online();
      expect(mockRender).toHaveBeenCalledTimes(2);
    });

    it("retries a failed update that left a page on screen", async () => {
      const { result, rerender } = setup();
      await answer(0, "<p>one</p>");
      rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
      await tick(100);
      await fail(1, new ApiError("Network Error", 503));

      await focus();
      expect(mockRender).toHaveBeenCalledTimes(3);
      await answer(2, "<p>two</p>");
      expect(result.current.html).toBe("<p>two</p>");
    });

    it("never retries on focus after a success", async () => {
      const { rerender } = setup();
      await answer(0, "<p>one</p>");
      await focus();
      await online();
      expect(mockRender).toHaveBeenCalledTimes(1);

      rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
      await tick(100);
      await answer(1, "<p>two</p>");
      await focus();
      expect(mockRender).toHaveBeenCalledTimes(2);
    });

    it("never retries on focus when the template cannot render, but the button asks again", async () => {
      const { result } = setup();
      await fail(0, templateError("Missing helper"));
      expect(result.current.error).toBe("Missing helper");

      await focus();
      await online();
      expect(mockRender).toHaveBeenCalledTimes(1);

      act(() => result.current.retry());
      expect(mockRender).toHaveBeenCalledTimes(2);
    });

    it("forgets the failure when the template changes", async () => {
      const { rerender } = setup();
      await fail(0, new ApiError("Server error", 500));
      rerender({ id: "tpl-2", data: { n: 1 }, key: 1 });
      await answer(1, "<p>two</p>");
      await focus();
      expect(mockRender).toHaveBeenCalledTimes(2);
    });

    it("stops listening on unmount", async () => {
      const { unmount } = setup();
      await fail(0, new ApiError("Server error", 500));
      unmount();
      await focus();
      expect(mockRender).toHaveBeenCalledTimes(1);
    });
  });

  describe("template change", () => {
    it("shows no page of the old template under the new id, and asks for the new one", async () => {
      const { result, rerender } = setup();
      await answer(0, "<p>A</p>");
      expect(result.current.html).toBe("<p>A</p>");

      rerender({ id: "tpl-2", data: { n: 1 }, key: 1 });
      // Already in the first pass after the change
      expect(result.current.html).toBe("");
      expect(mockRender).toHaveBeenLastCalledWith("tpl-2", { n: 1 }, undefined, undefined, undefined, undefined);

      await answer(1, "<p>B</p>");
      expect(result.current.html).toBe("<p>B</p>");
    });

    it("keeps no page when the new template fails to load", async () => {
      const { result, rerender } = setup();
      await answer(0, "<p>A</p>");

      rerender({ id: "tpl-2", data: { n: 1 }, key: 1 });
      await fail(1, new ApiError("Server error", 500));

      expect(result.current.html).toBe("");
      expect(result.current.error).toBe("The preview could not load. Try again.");
      expect(mockShowSnackbar).not.toHaveBeenCalled();
    });

    it("drops the old template's error", async () => {
      const { result, rerender } = setup();
      await fail(0, templateError("Missing helper"));
      expect(result.current.error).toBe("Missing helper");

      rerender({ id: "tpl-2", data: { n: 1 }, key: 1 });
      expect(result.current.error).toBeNull();
    });

    it("sends nothing while the template id is null, then renders the new one once", async () => {
      const { result, rerender } = setup();
      await answer(0, "<p>A</p>");

      // The container passes null until the composed template is for the new id
      rerender({ id: null, data: { n: 1 }, key: 1 });
      expect(result.current.html).toBe("");
      await tick(1000);
      expect(mockRender).toHaveBeenCalledTimes(1);

      rerender({ id: "tpl-2", data: { n: 1 }, key: 2 });
      expect(mockRender).toHaveBeenCalledTimes(2);
    });
  });

  describe("an answer during the debounce", () => {
    it("is not applied: the timer sends the next request, which is the one that counts", async () => {
      const { result, rerender } = setup();
      await answer(0, "<p>one</p>");
      rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
      await tick(100);
      expect(mockRender).toHaveBeenCalledTimes(2);

      // The user adds a bullet while that request is out: the debounce is running
      rerender({ id: "tpl-1", data: { n: 3 }, key: 3 });
      await tick(50);
      await answer(1, "<p>two, without the new bullet</p>");
      expect(result.current.html).toBe("<p>one</p>");
      expect(result.current.isRendering).toBe(true);

      await tick(50);
      expect(mockRender).toHaveBeenCalledTimes(3);
      expect(mockRender).toHaveBeenLastCalledWith("tpl-1", { n: 3 }, undefined, undefined, undefined, undefined);
      await answer(2, "<p>three</p>");
      expect(result.current.html).toBe("<p>three</p>");
      expect(result.current.isRendering).toBe(false);
    });

    it("drops a failure in that window too: the next request reports its own result", async () => {
      const { result, rerender } = setup();
      await answer(0, "<p>one</p>");
      rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
      await tick(100);
      rerender({ id: "tpl-1", data: { n: 3 }, key: 3 });
      await tick(50);
      await fail(1, new ApiError("Network Error", 503));

      expect(mockShowSnackbar).not.toHaveBeenCalled();
      expect(result.current.isRendering).toBe(true);

      await tick(50);
      await answer(2, "<p>three</p>");
      expect(result.current.html).toBe("<p>three</p>");
      expect(mockShowSnackbar).not.toHaveBeenCalled();
    });

    it("still reports when the request after the window fails", async () => {
      const { result, rerender } = setup();
      await answer(0, "<p>one</p>");
      rerender({ id: "tpl-1", data: { n: 2 }, key: 2 });
      await tick(100);
      rerender({ id: "tpl-1", data: { n: 3 }, key: 3 });
      await tick(50);
      await answer(1, "<p>two</p>");
      await tick(50);
      await fail(2, new ApiError("Network Error", 503));

      expect(result.current.html).toBe("<p>one</p>");
      expect(result.current.isRendering).toBe(false);
      expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    });
  });

  describe("renderedLists", () => {
    it("is the list lengths of the data the page on screen was rendered from", async () => {
      const first = { experience: [{ bullets: ["a", "b", "c", "d"] }], name: "Maya" };
      const { result, rerender } = setup({ id: "tpl-1", data: first, key: 1 });
      expect(result.current.renderedLists).toBe("");
      await answer(0, "<p>one</p>");
      expect(result.current.renderedLists).toBe("experience:1|experience.0.bullets:4");

      // A failed render leaves the page, and so its lengths, where they were
      rerender({ id: "tpl-1", data: { ...first, experience: [{ bullets: ["a", "c", "d"] }] }, key: 2 });
      await tick(100);
      await fail(1, new ApiError("Network Error", 503));
      expect(result.current.renderedLists).toBe("experience:1|experience.0.bullets:4");
    });

    it("counts only arrays, by path", () => {
      expect(listLengths({ a: [1, [2, 3]], b: { c: [] }, d: "x", e: null })).toBe("a:2|a.1:2|b.c:0");
      expect(listLengths(null)).toBe("");
    });
  });
});
