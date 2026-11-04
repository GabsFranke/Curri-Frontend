import React from "react";
import { act, render, screen } from "@testing-library/react";
import { TemplatePreviewContainer } from "../TemplatePreviewContainer";
import { ApiError } from "@/lib/api/client";
import type { StyleVariables } from "@/types/style.types";

type FrameProps = {
  isIframeReady: boolean;
  renderedHtml: string;
  onIframeReady: () => void;
  onIframeReset?: () => void;
  onIframeLoad?: () => void;
};

let frameProps: FrameProps;
let composed: { html: string; css: string } | null = null;
const mockRender = jest.fn();

jest.mock("../IframeRenderer", () => ({
  IframeRenderer: (props: FrameProps) => {
    frameProps = props;
    return null;
  },
}));

jest.mock("../TemplateRenderer", () => ({
  DEFAULT_PLACEHOLDER_DATA: {},
  TemplateRenderer: {
    extractTemplateDataFromComposed: (c: { html: string }) => ({
      htmlTemplate: c.html,
      baseCSS: "",
      previewData: {},
    }),
  },
}));

jest.mock("@/lib/api/templates", () => ({
  renderTemplate: (...args: unknown[]) => mockRender(...args),
}));

jest.mock("@/hooks/useComposedTemplate", () => ({
  useComposedTemplate: () => ({
    composedTemplate: composed,
    isLoading: false,
    error: null,
  }),
}));

jest.mock("@/store/templatePreview/TemplatePreviewProvider", () => ({
  useTemplatePreviewStore: () => 1,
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
    echoServer();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("shows the page the server renders, with its sample CV when no data is given", async () => {
    render(tree());
    await flush();

    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(mockRender).toHaveBeenCalledWith("tpl-1", undefined);
    expect(frameProps.renderedHtml).toBe("<p>first</p>");
  });

  it("sends the placeholder data when it is given", async () => {
    const placeholderData = { name: "Maya" };
    render(tree({ placeholderData }));
    await flush();

    expect(mockRender).toHaveBeenCalledWith("tpl-1", placeholderData);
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
});
