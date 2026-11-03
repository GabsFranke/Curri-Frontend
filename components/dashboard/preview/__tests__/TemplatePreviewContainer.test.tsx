import React from "react";
import { act, render } from "@testing-library/react";
import { TemplatePreviewContainer } from "../TemplatePreviewContainer";
import type { StyleVariables } from "@/types/style.types";

type FrameProps = {
  isIframeReady: boolean;
  renderedHtml: string;
  onIframeReady: () => void;
  onIframeReset?: () => void;
  onIframeLoad?: () => void;
};

let frameProps: FrameProps;
let composed: { html: string } | null = null;

jest.mock("../IframeRenderer", () => ({
  IframeRenderer: (props: FrameProps) => {
    frameProps = props;
    return null;
  },
}));

jest.mock("../TemplateRenderer", () => ({
  DEFAULT_PLACEHOLDER_DATA: {},
  TemplateRenderer: {
    initialize: jest.fn().mockResolvedValue(undefined),
    extractTemplateDataFromComposed: (c: { html: string }) => ({
      htmlTemplate: c.html,
      baseCSS: "",
      previewData: {},
    }),
    renderTemplate: (html: string) => ({ html, error: null }),
  },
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

const tree = () => <TemplatePreviewContainer content={CONTENT} styles={STYLES} />;

describe("TemplatePreviewContainer iframe readiness", () => {
  beforeEach(() => {
    (window as unknown as { __handlebarsInitialized?: boolean }).__handlebarsInitialized = true;
    composed = { html: "<p>first</p>" };
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("stays ready when the rendered HTML changes, and passes the new HTML", () => {
    const { rerender } = render(tree());
    expect(frameProps.renderedHtml).toBe("<p>first</p>");

    act(() => frameProps.onIframeReady());
    expect(frameProps.isIframeReady).toBe(true);

    composed = { html: "<p>second</p>" };
    rerender(tree());

    expect(frameProps.renderedHtml).toBe("<p>second</p>");
    expect(frameProps.isIframeReady).toBe(true);
  });

  it("resets on a real iframe reload and recovers 100 ms after load", () => {
    jest.useFakeTimers();
    render(tree());
    act(() => frameProps.onIframeReady());
    expect(frameProps.isIframeReady).toBe(true);

    act(() => frameProps.onIframeReset?.());
    expect(frameProps.isIframeReady).toBe(false);

    act(() => frameProps.onIframeLoad?.());
    expect(frameProps.isIframeReady).toBe(false);
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(frameProps.isIframeReady).toBe(true);
  });
});
