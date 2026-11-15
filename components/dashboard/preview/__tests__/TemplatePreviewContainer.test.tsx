import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { TemplatePreviewContainer, sampleOptions } from "../TemplatePreviewContainer";
import { ApiError } from "@/lib/api/client";
import type { StyleVariables } from "@/types/style.types";

type FrameProps = {
  scenePictures?: unknown;
  isIframeReady: boolean;
  renderedHtml: string;
  onIframeReady: () => void;
  onIframeReset?: () => void;
  onIframeLoad?: () => void;
  enableInlineEdit?: boolean;
  onPhotoClick?: unknown;
  placeholder?: React.ReactElement<{ src?: string | null; zoom?: number | null }>;
};

let frameProps: FrameProps;
let composed: { html: string; css: string; has_scenes?: boolean; scene_js?: string; scene_scale?: number; scene_runtime_version?: string } | null = null;
let composing = false;
let composeError: Error | null = null;
const mockRender = jest.fn();
// What the Sample tab chose; the zoom selectors read 1 as before
let mockSample = { persona: null as string | null, section_visibility: {} as Record<string, boolean>, section_order: [] as string[] };

jest.mock("../IframeRenderer", () => ({
  IframeRenderer: (props: FrameProps) => {
    frameProps = props;
    return null;
  },
}));

jest.mock("@/lib/api/templates", () => ({
  renderTemplate: (...args: unknown[]) => mockRender(...args),
}));

// The browser's drawer: what `draw` answers is up to each test (the real one needs a frame and a Worker).
const mockDraw = jest.fn();
const mockDispose = jest.fn();
jest.mock("@/lib/scenes/sceneHost", () => ({
  ...jest.requireActual("@/lib/scenes/sceneHost"),
  createSceneDrawer: () => ({ draw: (...args: unknown[]) => mockDraw(...args), dispose: () => mockDispose() }),
}));

const SCENE = { scene_js: "export default {}", scene_scale: 0.64, scene_runtime_version: "v1" };
const PICTURES = (color: string) => ({ cover: { as: "img", url: `data:image/png;base64,${color}` } });

jest.mock("@/hooks/useComposedTemplate", () => ({
  useComposedTemplate: () => ({
    composedTemplate: composed,
    isLoading: composing,
    error: composeError,
  }),
}));

jest.mock("@/store/templatePreview/TemplatePreviewProvider", () => ({
  useTemplatePreviewStore: (selector: (state: unknown) => unknown) =>
    selector({ zoom: 1, zoomFit: 1, sample: mockSample }),
  useTemplatePreviewStoreInstance: () => ({
    getState: () => ({ setFitZoom: jest.fn() }),
  }),
}));

const STYLES = {} as StyleVariables;
const CONTENT = { id: "tpl-1" } as never;

const tree = (props: Partial<React.ComponentProps<typeof TemplatePreviewContainer>> = {}) => (
  <TemplatePreviewContainer content={CONTENT} styles={STYLES} {...props} />
);

/** The server renders the composed HTML as it is. */
const echoServer = () => mockRender.mockImplementation(async () => ({ data: { html: composed?.html ?? "" } }));

const flush = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

describe("TemplatePreviewContainer", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    composed = { html: "<p>first</p>", css: "" };
    composing = false;
    composeError = null;
    mockSample = { persona: null, section_visibility: {}, section_order: [] };
    echoServer();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("shows the page the server renders, with its sample CV (no data sent)", async () => {
    render(tree());
    await flush();

    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(mockRender).toHaveBeenCalledWith("tpl-1", undefined, undefined, undefined, undefined, undefined);
    expect(frameProps.renderedHtml).toBe("<p>first</p>");
  });

  it("asks for the person and sections the Sample tab chose, and renders again when they change", async () => {
    const { rerender } = render(tree());
    await flush();

    mockSample = { persona: "maya-chen", section_visibility: { languages: true }, section_order: [] };
    rerender(tree());
    await flush(100);

    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender).toHaveBeenLastCalledWith("tpl-1", undefined, undefined, {
      persona: "maya-chen",
      section_visibility: { languages: true },
    }, undefined, undefined);
  });

  it("asks for the sample in the visitor's locale, outside the default one", async () => {
    const nextIntl = jest.requireMock("next-intl");
    jest.spyOn(nextIntl, "useLocale").mockReturnValue("es");
    try {
      render(tree());
      await flush();
    } finally {
      jest.restoreAllMocks();
    }

    expect(mockRender).toHaveBeenCalledWith("tpl-1", undefined, undefined, { locale: "es" }, undefined, undefined);
  });

  it("keeps inline editing off and has no photo click, so the sample photo shows no ring and no action", async () => {
    render(tree());
    await flush();

    expect(frameProps.enableInlineEdit).toBe(false);
    expect(frameProps.onPhotoClick).toBeUndefined();
  });

  it("stays ready when the template is edited, and shows the new page", async () => {
    const { rerender } = render(tree());
    await flush();
    act(() => frameProps.onIframeReady());
    expect(frameProps.isIframeReady).toBe(true);

    composed = { html: "<p>second</p>", css: "" };
    rerender(tree());
    await flush(100);

    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(frameProps.renderedHtml).toBe("<p>second</p>");
    expect(frameProps.isIframeReady).toBe(true);
  });

  it("sends nothing for a style change", async () => {
    const { rerender } = render(tree({ styleRevision: 1 }));
    await flush();

    rerender(tree({ styleRevision: 2, styles: { primary: "#fff" } as unknown as StyleVariables }));
    await flush(1000);

    expect(mockRender).toHaveBeenCalledTimes(1);
  });

  it("renders once, 400 ms after the last style change, with the new styles, when the template has 3D", async () => {
    composed = { html: "<p>first</p>", css: "", has_scenes: true };
    const first = { primary: "#111111" } as unknown as StyleVariables;
    const { rerender } = render(tree({ styles: first }));
    await flush();
    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(mockRender.mock.calls[0][4]).toBe(first);

    // A slider drag: many changes, each before the 400 ms are over
    let latest = first;
    for (const color of ["#222222", "#333333", "#444444"]) {
      latest = { primary: color } as unknown as StyleVariables;
      rerender(tree({ styles: latest }));
      await flush(300);
    }
    expect(mockRender).toHaveBeenCalledTimes(1);

    // The 400 ms are over at 100 more, then the hook's own 100 ms debounce
    await flush(100);
    await flush(100);
    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender.mock.calls[1][4]).toEqual({ primary: "#444444" });
    expect(frameProps.renderedHtml).toBe("<p>first</p>");
  });

  describe("a template with 3D the browser can draw", () => {
    beforeEach(() => {
      composed = { html: "<p>first</p>", css: "", has_scenes: true, ...SCENE };
      mockDraw.mockImplementation(async (_js: string, styles: { primary: string }) => PICTURES(styles.primary));
    });

    it("renders with scenes: false and no styles, and draws on every style change with no settle delay", async () => {
      const { rerender } = render(tree({ styles: { primary: "AAAA" } as unknown as StyleVariables }));
      await flush();

      expect(mockRender).toHaveBeenCalledTimes(1);
      expect(mockRender.mock.calls[0][4]).toBeUndefined();
      expect(mockRender.mock.calls[0][5]).toBe(false);
      expect(frameProps.scenePictures).toEqual(PICTURES("AAAA"));

      rerender(tree({ styles: { primary: "BBBB" } as unknown as StyleVariables }));
      await flush(10);
      expect(frameProps.scenePictures).toEqual(PICTURES("BBBB"));
      await flush(1000);
      expect(mockRender).toHaveBeenCalledTimes(1);
      expect(mockDraw).toHaveBeenCalledTimes(2);
    });

    it("goes back to the server's pictures after a failed draw", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      mockDraw.mockRejectedValue(new Error("no WebGL2"));
      const first = { primary: "AAAA" } as unknown as StyleVariables;
      render(tree({ styles: first }));
      await flush();
      await flush(500);

      expect(warn).toHaveBeenCalled();
      expect(mockRender).toHaveBeenCalledTimes(2);
      expect(mockRender.mock.calls[1][4]).toBe(first);
      expect(mockRender.mock.calls[1][5]).toBeUndefined();
      warn.mockRestore();
    });
  });

  it("keeps the server's pictures for a template with 3D when the backend sends no scene", async () => {
    composed = { html: "<p>first</p>", css: "", has_scenes: true };
    render(tree({ styles: { primary: "AAAA" } as unknown as StyleVariables }));
    await flush();

    expect(mockDraw).not.toHaveBeenCalled();
    expect(mockRender.mock.calls[0][4]).toEqual({ primary: "AAAA" });
    expect(mockRender.mock.calls[0][5]).toBeUndefined();
  });

  it("sends no style variables for a template without 3D", async () => {
    render(tree({ styles: { primary: "#111111" } as unknown as StyleVariables }));
    await flush();

    expect(mockRender.mock.calls[0][4]).toBeUndefined();
  });

  it("keeps the page when a refetch of the composed template fails, and shows the error when there is none", async () => {
    composeError = new Error("Network Error");
    const { rerender } = render(tree());
    await flush();

    expect(screen.queryByText("Preview error")).toBeNull();
    expect(frameProps.renderedHtml).toBe("<p>first</p>");

    composed = null;
    rerender(tree());
    await flush();

    expect(screen.getByText("Preview error")).toBeTruthy();
    expect(screen.getByText("Network Error")).toBeTruthy();
  });

  it("shows the server's message in the Preview error panel when the template cannot render", async () => {
    // As the axios interceptor builds it from the backend's wrapped body
    const message = { message: "Unclosed block: if", code: "TEMPLATE_RENDER_FAILED" };
    mockRender.mockRejectedValue(new ApiError(message as unknown as string, 422, { statusCode: 422, message } as never));
    render(tree());
    await flush();

    expect(screen.getByText("Preview error")).toBeTruthy();
    expect(screen.getByText("Unclosed block: if")).toBeTruthy();
  });

  it("resets on a real iframe reload and recovers 100 ms after load", async () => {
    render(tree());
    await flush();
    act(() => frameProps.onIframeReady());
    expect(frameProps.isIframeReady).toBe(true);

    act(() => frameProps.onIframeReset?.());
    expect(frameProps.isIframeReady).toBe(false);

    act(() => frameProps.onIframeLoad?.());
    expect(frameProps.isIframeReady).toBe(false);
    await flush(100);
    expect(frameProps.isIframeReady).toBe(true);
  });

  it("shows the error with a Try again button that renders again", async () => {
    mockRender.mockRejectedValueOnce(new ApiError("Server error", 500));
    render(tree());
    await flush();
    expect(screen.getByText("The preview could not load. Try again.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await flush();

    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(frameProps.renderedHtml).toBe("<p>first</p>");
  });

  it("keeps the Try again button on a template that cannot render, which focus does not retry", async () => {
    const message = { message: "Missing helper", code: "TEMPLATE_RENDER_FAILED" };
    mockRender.mockRejectedValue(new ApiError(message as unknown as string, 422, { statusCode: 422, message } as never));
    render(tree());
    await flush();

    await act(async () => void window.dispatchEvent(new Event("focus")));
    await flush();
    expect(mockRender).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await flush();
    expect(mockRender).toHaveBeenCalledTimes(2);
  });

  it("mounts the frame at once behind the sheet, with no Skeleton, while the template is on its way", () => {
    composed = null;
    render(tree({ content: null, isLoading: true, placeholderSrc: "https://img/page-1.webp" }));

    expect(frameProps.renderedHtml).toBe("");
    expect(document.querySelector(".MuiSkeleton-root")).toBeNull();
    expect(screen.queryByText("No Template Selected")).toBeNull();
    expect(frameProps.placeholder?.props.src).toBe("https://img/page-1.webp");
    // The viewer has not zoomed: the sheet follows the width like the page
    expect(frameProps.placeholder?.props.zoom).toBeNull();
  });

  it("still says no template is selected once loading is over and there is none", () => {
    render(tree({ content: null }));
    expect(screen.getByText("No Template Selected")).toBeInTheDocument();
  });

  it("gives the frame no page, not the old one, and no Skeleton, while another template composes", async () => {
    const { rerender } = render(tree());
    await flush();
    expect(frameProps.renderedHtml).toBe("<p>first</p>");

    composed = null;
    composing = true;
    mockRender.mockClear();
    rerender(tree({ content: { id: "tpl-2" } as never }));
    await flush(1000);

    expect(document.querySelector(".MuiSkeleton-root")).toBeNull();
    expect(frameProps.renderedHtml).toBe("");
    expect(mockRender).not.toHaveBeenCalled();

    composed = { html: "<p>second</p>", css: "" };
    composing = false;
    rerender(tree({ content: { id: "tpl-2" } as never }));
    await flush();

    expect(document.querySelector(".MuiSkeleton-root")).toBeNull();
    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(frameProps.renderedHtml).toBe("<p>second</p>");
  });

  it("shows no Skeleton when the same template revalidates or renders again with a page on screen", async () => {
    const { rerender } = render(tree());
    await flush();

    composing = true;
    mockRender.mockImplementation(() => new Promise(() => undefined));
    composed = { html: "<p>edited</p>", css: "" };
    rerender(tree());
    await flush(100);

    expect(document.querySelector(".MuiSkeleton-root")).toBeNull();
    expect(frameProps.renderedHtml).toBe("<p>first</p>");
  });
});

describe("sampleOptions", () => {
  const none = { persona: null, section_visibility: {}, section_order: [] };

  it("asks for nothing in the default locale when nothing was changed", () => {
    expect(sampleOptions(none, "en")).toBeUndefined();
  });

  it("names the locale outside the default one, with what the user changed", () => {
    expect(sampleOptions(none, "pt")).toEqual({ locale: "pt" });
    expect(sampleOptions({ ...none, persona: "maya-chen" }, "pt")).toEqual({ locale: "pt", persona: "maya-chen" });
    expect(sampleOptions({ ...none, persona: "maya-chen" }, "en")).toEqual({ persona: "maya-chen" });
  });
});
