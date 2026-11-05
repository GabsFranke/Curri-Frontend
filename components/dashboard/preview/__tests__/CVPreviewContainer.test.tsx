import React from "react";
import { act, render } from "@testing-library/react";
import { CVPreviewContainer } from "../CVPreviewContainer";
import type { StyleVariables } from "@/types/style.types";
import { usePhotoStore } from "@/store/photoStore";

type FrameProps = { renderedHtml: string };

let frameProps: FrameProps;
const mockRender = jest.fn();

jest.mock("../IframeRenderer", () => ({
  IframeRenderer: (props: FrameProps) => {
    frameProps = props;
    return null;
  },
}));

jest.mock("@/lib/api/templates", () => ({
  renderTemplate: (...args: unknown[]) => mockRender(...args),
}));

jest.mock("@/hooks/useComposedTemplate", () => ({
  useComposedTemplate: () => ({
    composedTemplate: { html: "<p>{{name}}</p>", css: "" },
    isLoading: false,
    error: null,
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
    }, "cv-1");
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
      "cv-1"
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
      "cv-1"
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
});
