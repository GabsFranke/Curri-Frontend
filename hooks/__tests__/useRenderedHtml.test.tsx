import { act, renderHook } from "@testing-library/react";
import { useRenderedHtml } from "../useRenderedHtml";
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
  new ApiError(message as string, status, {
    statusCode: status,
    timestamp: "2026-11-04T10:00:00.000Z",
    path: "/api/v1/templates/tpl-1/render",
    message,
  } as never);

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
    expect(mockRender).toHaveBeenCalledWith("tpl-1", { n: 1 }, undefined);
    expect(result.current).toEqual({ html: "", error: null, isRendering: true });
  });

  it("sends the CV's id as the third argument so the server prints that CV's photo", () => {
    renderHook(() => useRenderedHtml("tpl-1", { n: 1 }, 1, "cv-1"));

    expect(mockRender).toHaveBeenCalledWith("tpl-1", { n: 1 }, "cv-1");
  });

  it("sends nothing without a template", () => {
    setup({ id: null, data: { n: 1 }, key: 1 });
    expect(mockRender).not.toHaveBeenCalled();
  });

  it("passes no data when it is null, so the server uses its sample CV", () => {
    setup({ id: "tpl-1", data: null, key: 1 });
    expect(mockRender).toHaveBeenCalledWith("tpl-1", undefined, undefined);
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
    expect(mockRender).toHaveBeenLastCalledWith("tpl-1", { n: 4 }, undefined);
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
    expect(mockRender).toHaveBeenLastCalledWith("tpl-1", { n: 3 }, undefined);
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
    ["a 400 with a list of messages", wireError(400, ["data must be an object", "data is required"])],
    ["a 400 with a message", wireError(400, "Bad request")],
    ["a 403", wireError(403, "Forbidden")],
    ["a 404", wireError(404, "Template not found")],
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
    expect(mockRender).toHaveBeenLastCalledWith("tpl-2", { n: 1 }, undefined);

    await answer(0, "<p>old template</p>");
    expect(result.current.html).toBe("");

    await answer(1, "<p>new template</p>");
    expect(result.current.html).toBe("<p>new template</p>");
  });
});
