import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CVPreviewContainer } from "../CVPreviewContainer";
import type { StyleVariables } from "@/types/style.types";
import { usePhotoStore } from "@/store/photoStore";
import { ApiError } from "@/lib/api/client";

type FrameProps = {
  renderedHtml: string;
  scenePictures?: unknown;
  onElementClick?: (payload: never) => void;
  onIframeLoad: () => void;
  onIframeReady: () => void;
  placeholder?: React.ReactElement<{ src?: string | null; zoom?: number | null }>;
};

let frameProps: FrameProps;
let mockFrameMounts = 0;
const mockRender = jest.fn();

jest.mock("../IframeRenderer", () => ({
  IframeRenderer: (props: FrameProps) => {
    const { useEffect } = jest.requireActual("react");
    frameProps = props;
    useEffect(() => {
      mockFrameMounts += 1;
    }, []);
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

// What the real hook gives: no data for a template that is still loading, never another template's
let mockComposed: { html: string; css: string; has_scenes?: boolean; scene_js?: string; scene_scale?: number; scene_runtime_version?: string } | null = { html: "<p>{{name}}</p>", css: "" };
let mockComposing = false;
let mockComposeError: Error | null = null;

jest.mock("@/hooks/useComposedTemplate", () => ({
  useComposedTemplate: () => ({
    composedTemplate: mockComposed,
    isLoading: mockComposing,
    error: mockComposeError,
  }),
}));

jest.mock("@/store/cvPreview/CVPreviewProvider", () => ({
  useCVPreviewStore: () => 1,
  useCVPreviewStoreInstance: () => ({
    getState: () => ({ setTotalPages: jest.fn(), setError: jest.fn(), setFitZoom: jest.fn() }),
  }),
}));

const STYLES = {} as StyleVariables;

const PREVIEW_CONTENT = { name: "Maya", summary: "Builds things" };
const METADATA = { summary: { title: "Summary" } };

const cv = (extra: Record<string, unknown> = {}) =>
  ({
    id: "cv-1",
    template: { id: "tpl-1" },
    preview_content: PREVIEW_CONTENT,
    section_metadata: METADATA,
    section_visibility: { summary: true, skills: true },
    section_order: ["summary", "skills"],
    style_overrides: {},
    ...extra,
  }) as never;

const tree = (props: Partial<React.ComponentProps<typeof CVPreviewContainer>> = {}) => (
  <CVPreviewContainer content={cv()} styles={STYLES} styleRevision={0} {...props} />
);

const flush = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

describe("CVPreviewContainer", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockComposed = { html: "<p>{{name}}</p>", css: "" };
    mockComposing = false;
    mockComposeError = null;
    mockRender.mockImplementation(async (_id: string, data: { section_order?: string[] }) => ({
      data: { html: `<p>${(data.section_order ?? []).join(",")}</p>` },
    }));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("renders once on mount with the CV data, for a CV with no revision yet", async () => {
    render(tree({ styleRevision: undefined }));
    await flush();

    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(mockRender).toHaveBeenCalledWith("tpl-1", {
      name: "Maya",
      summary: "Builds things",
      section_metadata: METADATA,
      section_visibility: { summary: true, skills: true },
      section_order: ["summary", "skills"],
      cv_language: null,
    }, "cv-1", undefined, undefined, undefined);
    expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");
  });

  it("renders again, with the same data, when the user's photo changes: the server puts the photo in the page", async () => {
    usePhotoStore.setState({ photoRevision: 0 });
    render(tree());
    await flush();
    expect(mockRender).toHaveBeenCalledTimes(1);

    act(() => usePhotoStore.getState().bumpPhotoRevision());
    await flush(100);

    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender.mock.calls[1]).toEqual(mockRender.mock.calls[0]);

    // Nothing else changed: no more requests.
    await flush(1000);
    expect(mockRender).toHaveBeenCalledTimes(2);
  });

  it("sends nothing for a style-only change", async () => {
    const { rerender } = render(tree());
    await flush();

    // A style change makes a new document with the same content
    rerender(tree({ content: cv({ style_overrides: { primary: "#123456" } }), styleRevision: 1 }));
    await flush(1000);
    rerender(tree({ content: cv({ style_overrides: { primary: "#654321" } }), styleRevision: 2 }));
    await flush(1000);

    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");
  });

  it("renders once, 400 ms after the last style change, with the new styles, when the template has 3D", async () => {
    mockComposed = { html: "<p>{{name}}</p>", css: "", has_scenes: true };
    const first = { primary: "#111111" } as unknown as StyleVariables;
    const { rerender } = render(tree({ styles: first }));
    await flush();
    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(mockRender.mock.calls[0][4]).toBe(first);

    // A slider drag: many changes, each before the 400 ms are over
    for (const color of ["#222222", "#333333", "#444444"]) {
      rerender(tree({ styles: { primary: color } as unknown as StyleVariables }));
      await flush(300);
    }
    expect(mockRender).toHaveBeenCalledTimes(1);

    // The 400 ms are over at 100 more, then the hook's own 100 ms debounce
    await flush(100);
    await flush(100);
    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender.mock.calls[1][4]).toEqual({ primary: "#444444" });
    expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");

    await flush(1000);
    expect(mockRender).toHaveBeenCalledTimes(2);
  });

  describe("a template with 3D the browser can draw", () => {
    beforeEach(() => {
      mockComposed = { html: "<p>{{name}}</p>", css: "", has_scenes: true, ...SCENE };
      mockDraw.mockImplementation(async (_js: string, styles: { primary: string }) => PICTURES(styles.primary));
    });

    it("renders with scenes: false and no styles, draws on every style change with no settle delay, and sends the pictures to the frame", async () => {
      const { rerender } = render(tree({ styles: { primary: "AAAA" } as unknown as StyleVariables }));
      await flush();

      expect(mockRender).toHaveBeenCalledTimes(1);
      expect(mockRender.mock.calls[0][4]).toBeUndefined();
      expect(mockRender.mock.calls[0][5]).toBe(false);
      expect(mockDraw).toHaveBeenCalledTimes(1);
      expect(mockDraw).toHaveBeenLastCalledWith(SCENE.scene_js, { primary: "AAAA" }, 0.64, "v1");
      expect(frameProps.scenePictures).toEqual(PICTURES("AAAA"));

      // A drag: each change draws at once, and the server hears nothing of it
      for (const color of ["BBBB", "CCCC", "DDDD"]) {
        rerender(tree({ styles: { primary: color } as unknown as StyleVariables }));
        await flush(10);
        expect(frameProps.scenePictures).toEqual(PICTURES(color));
      }
      await flush(1000);
      expect(mockDraw).toHaveBeenCalledTimes(4);
      expect(mockRender).toHaveBeenCalledTimes(1);
    });

    it("still renders again when the content changes", async () => {
      const { rerender } = render(tree());
      await flush();
      rerender(tree({ content: cv({ section_order: ["skills", "summary"] }) }));
      await flush(100);

      expect(mockRender).toHaveBeenCalledTimes(2);
      expect(mockRender.mock.calls[1][5]).toBe(false);
    });

    it("goes back to the server's pictures after a failed draw: styles in the render, 400 ms after the last change", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      mockDraw.mockRejectedValue(new Error("no WebGL2"));
      const first = { primary: "AAAA" } as unknown as StyleVariables;
      const { rerender } = render(tree({ styles: first }));
      await flush();

      expect(warn).toHaveBeenCalled();
      // The key gained the styles: the same template renders again, now with them
      await flush(500);
      expect(mockRender).toHaveBeenCalledTimes(2);
      expect(mockRender.mock.calls[1][4]).toBe(first);
      expect(mockRender.mock.calls[1][5]).toBeUndefined();
      expect(frameProps.scenePictures).toBeNull();

      // A style change renders once, as it did before
      rerender(tree({ styles: { primary: "BBBB" } as unknown as StyleVariables }));
      await flush(300);
      expect(mockRender).toHaveBeenCalledTimes(2);
      await flush(100);
      await flush(100);
      expect(mockRender).toHaveBeenCalledTimes(3);
      expect(mockRender.mock.calls[2][4]).toEqual({ primary: "BBBB" });
      expect(mockDraw).toHaveBeenCalledTimes(1);
      warn.mockRestore();
    });

    it("does not count a replaced draw as a failure", async () => {
      const { SceneSupersededError } = jest.requireActual("@/lib/scenes/sceneHost");
      mockDraw.mockRejectedValue(new SceneSupersededError());
      render(tree());
      await flush(1000);

      expect(mockRender).toHaveBeenCalledTimes(1);
      expect(mockRender.mock.calls[0][5]).toBe(false);
    });
  });

  it("keeps the server's pictures for a template with 3D when the backend sends no scene", async () => {
    mockComposed = { html: "<p>{{name}}</p>", css: "", has_scenes: true };
    render(tree({ styles: { primary: "AAAA" } as unknown as StyleVariables }));
    await flush();

    expect(mockDraw).not.toHaveBeenCalled();
    expect(mockRender.mock.calls[0][4]).toEqual({ primary: "AAAA" });
    expect(mockRender.mock.calls[0][5]).toBeUndefined();
  });

  it("sends no style variables, and no render, for a style change of a template without 3D", async () => {
    const { rerender } = render(tree({ styles: { primary: "#111111" } as unknown as StyleVariables }));
    await flush();
    expect(mockRender.mock.calls[0][4]).toBeUndefined();

    rerender(tree({ styles: { primary: "#222222" } as unknown as StyleVariables }));
    await flush(1000);

    expect(mockRender).toHaveBeenCalledTimes(1);
  });

  it("sends one request with the latest data when what the page shows changes", async () => {
    const { rerender } = render(tree());
    await flush();

    rerender(
      tree({
        content: cv({
          section_visibility: { summary: false, skills: true },
          section_order: ["skills", "summary"],
        }),
      })
    );
    await flush(100);

    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender).toHaveBeenLastCalledWith(
      "tpl-1",
      expect.objectContaining({
        section_visibility: { summary: false, skills: true },
        section_order: ["skills", "summary"],
      }),
      "cv-1",
      undefined,
      undefined,
      undefined
    );
    expect(frameProps.renderedHtml).toBe("<p>skills,summary</p>");
  });

  it("renders a section order or visibility change that the store did not count as a content revision", async () => {
    const { rerender } = render(tree());
    await flush();

    rerender(tree({ content: cv({ section_order: ["skills", "summary"] }) }));
    await flush(100);

    expect(mockRender).toHaveBeenCalledTimes(2);
    expect(mockRender).toHaveBeenLastCalledWith(
      "tpl-1",
      expect.objectContaining({ section_order: ["skills", "summary"] }),
      "cv-1",
      undefined,
      undefined,
      undefined
    );
  });

  it("keeps the page on screen while the next render is on its way", async () => {
    const { rerender } = render(tree());
    await flush();
    expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");

    mockRender.mockImplementation(() => new Promise(() => undefined));
    rerender(tree({ content: cv({ section_order: ["skills", "summary"] }) }));
    await flush(100);

    expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");
  });

  describe("a failed render", () => {
    it("keeps the page when a refetch of the composed template fails, and shows the error when there is none", async () => {
      mockComposeError = new Error("Network Error");
      const { rerender } = render(tree());
      await flush();

      expect(screen.queryByText("Preview error")).toBeNull();
      expect(frameProps.renderedHtml).not.toBe("");

      mockComposed = null;
      rerender(tree());
      await flush();

      expect(screen.getByText("Preview error")).toBeInTheDocument();
      expect(screen.getByText("Network Error")).toBeInTheDocument();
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
      expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");
    });
  });

  describe("the frame itself", () => {
    // A frame loads once; every `load` is reported through onIframeLoad.
    const load = () => act(() => frameProps.onIframeLoad());
    const ready = () => act(() => frameProps.onIframeReady());

    it("mounts the frame again when it loads a second time (it navigated), once per navigation", async () => {
      render(tree());
      await flush();
      const mounted = mockFrameMounts;

      load();
      await flush(200);
      expect(mockFrameMounts).toBe(mounted);

      load();
      await flush();
      expect(mockFrameMounts).toBe(mounted + 1);

      // The new frame's own first load is not a navigation: no loop.
      load();
      await flush(200);
      expect(mockFrameMounts).toBe(mounted + 1);

      load();
      await flush();
      expect(mockFrameMounts).toBe(mounted + 2);
    });

    it("counts loads afresh for a frame that comes back after the error panel", async () => {
      const { rerender } = render(tree());
      await flush();
      load();
      await flush(200);
      mockRender.mockRejectedValueOnce(new ApiError("Server error", 500));
      rerender(tree({ content: cv({ template: { id: "tpl-2" } }) }));
      await flush(100);
      expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      await flush();
      const mounted = mockFrameMounts;

      load();
      await flush(200);

      expect(mockFrameMounts).toBe(mounted);
    });

    it("shows the failure panel with Try again when the controller never says READY, and Try again mounts the frame again", async () => {
      render(tree());
      await flush();
      load();
      await flush(14000);
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();

      await flush(1500);
      expect(screen.getByText("Preview error")).toBeInTheDocument();
      expect(screen.getByText("The preview did not load.")).toBeInTheDocument();
      const renders = mockRender.mock.calls.length;
      const mounted = mockFrameMounts;

      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      await flush();

      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
      expect(mockFrameMounts).toBe(mounted + 1);
      // The frame was the problem, not the render.
      expect(mockRender).toHaveBeenCalledTimes(renders);

      ready();
      await flush(60000);
      expect(screen.queryByText("Preview error")).toBeNull();
    });

    it("never shows the failure panel for a slow but healthy load", async () => {
      render(tree());
      await flush();

      await flush(12000);
      load();
      await flush(2500);
      ready();
      await flush(120000);

      expect(screen.queryByText("Preview error")).toBeNull();
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    });
  });

  describe("before the CV is there", () => {
    it("mounts the frame at once behind a blank sheet, with no Skeleton, and keeps it when the CV arrives", async () => {
      mockComposed = null;
      mockComposing = true;
      const { rerender } = render(tree({ content: null, isLoading: true }));
      await flush();

      expect(document.querySelector(".MuiSkeleton-root")).toBeNull();
      expect(screen.queryByText("No CV Selected")).toBeNull();
      expect(frameProps.renderedHtml).toBe("");
      // Blank paper: a CV's thumbnail is too small to stretch to a page
      expect(frameProps.placeholder?.props.src).toBeUndefined();
      const mounts = mockFrameMounts;

      mockComposed = { html: "<p>{{name}}</p>", css: "" };
      mockComposing = false;
      rerender(tree());
      await flush();

      // The frame that booted behind the sheet is the one that shows the page
      expect(mockFrameMounts).toBe(mounts);
      expect(frameProps.renderedHtml).not.toBe("");
    });

    it("still says no CV is selected once loading is over and there is none", () => {
      render(tree({ content: null }));
      expect(screen.getByText("No CV Selected")).toBeInTheDocument();
    });
  });

  describe("a template switch", () => {
    const withTemplate = (id: string) => cv({ template: { id } });
    const skeleton = () => document.querySelector(".MuiSkeleton-root");

    it("gives the frame no page, not the old one under the new template, and no Skeleton, until the new one renders", async () => {
      const { rerender } = render(tree());
      await flush();
      expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");
      expect(skeleton()).toBeNull();

      // The new template is composing: the hook has no data for it
      mockComposed = null;
      mockComposing = true;
      mockRender.mockClear();
      rerender(tree({ content: withTemplate("tpl-2") }));
      await flush(1000);

      expect(skeleton()).toBeNull();
      expect(frameProps.renderedHtml).toBe("");
      expect(mockRender).not.toHaveBeenCalled();

      mockComposed = { html: "<p>{{other}}</p>", css: "" };
      mockComposing = false;
      rerender(tree({ content: withTemplate("tpl-2") }));
      await flush();

      expect(mockRender).toHaveBeenCalledTimes(1);
      expect(mockRender).toHaveBeenCalledWith("tpl-2", expect.anything(), "cv-1", undefined, undefined, undefined);
      expect(skeleton()).toBeNull();
      expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");
    });

    it("shows the error and its button, not the old page, when the new template fails to render", async () => {
      const { rerender } = render(tree());
      await flush();

      mockRender.mockRejectedValue(new ApiError("Server error", 500));
      rerender(tree({ content: withTemplate("tpl-2") }));
      await flush();

      expect(screen.getByText("The preview could not load. Try again.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    });

    it("shows no Skeleton when the same template revalidates with a page on screen", async () => {
      const { rerender } = render(tree());
      await flush();

      // SWR revalidating (focus, Curri writing the template): data stays, a render may be on its way
      mockComposing = true;
      mockRender.mockImplementation(() => new Promise(() => undefined));
      rerender(tree({ content: cv({ section_order: ["skills", "summary"] }) }));
      await flush(100);

      expect(skeleton()).toBeNull();
      expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");

      mockComposed = { html: "<p>{{name}} written by Curri</p>", css: "" };
      rerender(tree({ content: cv({ section_order: ["skills", "summary"] }) }));
      await flush(100);

      expect(skeleton()).toBeNull();
      expect(frameProps.renderedHtml).toBe("<p>summary,skills</p>");
    });
  });

  describe("a click on a line", () => {
    const BULLETS = ["a", "b", "c", "d"];
    const withBullets = (bullets: string[], extra: Record<string, unknown> = {}) =>
      cv({ preview_content: { name: "Maya", experience: [{ bullets }] }, ...extra });
    const click = { elementId: "experience.0.bullets.2" } as never;
    const onElementClick = jest.fn();

    beforeEach(() => {
      onElementClick.mockClear();
      mockRender.mockImplementation(async (_id: string, data: { experience: { bullets: string[] }[] }) => ({
        data: { html: `<p>${data.experience[0].bullets.join("")}</p>` },
      }));
    });

    it("goes through while the page and the store have the same lists", async () => {
      render(tree({ content: withBullets(BULLETS), onElementClick }));
      await flush();

      frameProps.onElementClick?.(click);
      expect(onElementClick).toHaveBeenCalledWith(click);
    });

    it("is ignored after a line is deleted and the render fails: the page still has the old paths", async () => {
      const { rerender } = render(tree({ content: withBullets(BULLETS), onElementClick }));
      await flush();

      mockRender.mockRejectedValue(new ApiError("Network Error", 503));
      rerender(tree({ content: withBullets(["a", "c", "d"]), onElementClick }));
      await flush(100);
      expect(frameProps.renderedHtml).toBe("<p>abcd</p>");

      frameProps.onElementClick?.(click);
      expect(onElementClick).not.toHaveBeenCalled();
    });

    it("is ignored while the render after the deletion is on its way", async () => {
      const { rerender } = render(tree({ content: withBullets(BULLETS), onElementClick }));
      await flush();

      mockRender.mockImplementation(() => new Promise(() => undefined));
      rerender(tree({ content: withBullets(["a", "c", "d"]), onElementClick }));
      await flush(10);

      frameProps.onElementClick?.(click);
      expect(onElementClick).not.toHaveBeenCalled();
    });

    it("is allowed again once the new page lands", async () => {
      const { rerender } = render(tree({ content: withBullets(BULLETS), onElementClick }));
      await flush();

      mockRender.mockRejectedValueOnce(new ApiError("Network Error", 503));
      rerender(tree({ content: withBullets(["a", "c", "d"]), onElementClick }));
      await flush(100);
      frameProps.onElementClick?.(click);
      expect(onElementClick).not.toHaveBeenCalled();

      // The window gaining focus asks again
      await act(async () => void window.dispatchEvent(new Event("focus")));
      await flush();

      expect(frameProps.renderedHtml).toBe("<p>acd</p>");
      frameProps.onElementClick?.(click);
      expect(onElementClick).toHaveBeenCalledTimes(1);
    });

    it("is allowed for a text edit that is still to render: the lists have the same lengths", async () => {
      const { rerender } = render(tree({ content: withBullets(BULLETS), onElementClick }));
      await flush();

      mockRender.mockImplementation(() => new Promise(() => undefined));
      rerender(tree({ content: withBullets(["a", "b", "C", "d"]), onElementClick }));
      await flush(100);

      frameProps.onElementClick?.(click);
      expect(onElementClick).toHaveBeenCalledTimes(1);
    });

    it("is ignored when a bullet was added and the page has not caught up, and the add bullet path never goes through it", async () => {
      const { rerender } = render(tree({ content: withBullets(BULLETS), onElementClick }));
      await flush();

      // The toolbar's add bullet writes the store and starts the edit itself: no click involved
      mockRender.mockImplementation(() => new Promise(() => undefined));
      rerender(tree({ content: withBullets(["a", "b", "", "c", "d"]), onElementClick }));
      await flush(100);

      frameProps.onElementClick?.(click);
      expect(onElementClick).not.toHaveBeenCalled();
    });
  });
});
