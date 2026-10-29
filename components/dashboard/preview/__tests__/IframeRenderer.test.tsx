import React from "react";
import { act, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { IframeRenderer } from "../IframeRenderer";
import type { StyleVariables } from "@/types/style.types";

const STYLES = { typography: {}, colors: {}, layout: { page: { margin_top: "20mm" } } } as unknown as StyleVariables;

const renderFrame = (props: Partial<React.ComponentProps<typeof IframeRenderer>> = {}) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <IframeRenderer
        renderedHtml=""
        styles={STYLES}
        baseCSS=""
        additionalCSS=""
        zoomLevel={0.8}
        currentPage={1}
        showPageBreaks
        enableInlineEdit
        isTemplate={false}
        isIframeReady
        onIframeReady={jest.fn()}
        {...props}
      />
    </ThemeProvider>
  );

/** The style blocks the frame last received. */
const lastStyles = (post: jest.SpyInstance) => {
  const call = [...post.mock.calls].reverse().find(([message]) => message.type === "STYLE_CHANGE");
  return call![0].payload.styles as Record<string, string>;
};

describe("IframeRenderer", () => {
  it("has no floating Save button: the CV saves as it changes", () => {
    renderFrame();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
  });

  it("sends the A4 sheets with the paper's colours, the page margins and the zoom", () => {
    jest.useFakeTimers();
    const post = jest.spyOn(window.HTMLIFrameElement.prototype, "contentWindow", "get");
    const postMessage = jest.fn();
    post.mockReturnValue({ postMessage } as unknown as Window);
    try {
      const { rerender } = renderFrame();
      const theme = createAppTheme();

      let styles = lastStyles(postMessage);
      expect(styles["page-break-styles"]).toContain("--curri-page-gap: 60px;");
      expect(styles["page-break-styles"]).toContain(`--curri-paper: ${theme.tokens.paper.bg};`);
      expect(styles["page-break-styles"]).toContain(`--curri-hover: ${theme.tokens.paper.hover};`);
      expect(styles["page-break-styles"]).toContain(`--curri-accent: ${theme.palette.primary.main};`);
      expect(styles["a4-constraints"]).toContain("--curri-page-mt: var(--layout-page-margin-top, 20mm);");
      expect(styles["zoom-styles"]).toContain("--curri-zoom: 0.8;");
      expect(styles["inline-editor-styles"]).toContain("@media (prefers-reduced-motion: reduce)");

      rerender(
        <ThemeProvider theme={theme}>
          <IframeRenderer
            renderedHtml=""
            styles={STYLES}
            baseCSS=""
            additionalCSS=""
            zoomLevel={0.8}
            currentPage={1}
            showPageBreaks={false}
            enableInlineEdit
            isTemplate={false}
            isIframeReady
            onIframeReady={jest.fn()}
          />
        </ThemeProvider>
      );
      // Style updates are throttled to a frame.
      act(() => {
        jest.advanceTimersByTime(20);
      });
      styles = lastStyles(postMessage);
      expect(styles["page-break-styles"]).toContain("--curri-page-gap: 0px;");
    } finally {
      post.mockRestore();
      jest.useRealTimers();
    }
  });

  it("passes on the zoom the page measured to fit its width", () => {
    const onFitZoom = jest.fn();
    const onIframeReady = jest.fn();
    renderFrame({ onFitZoom, onIframeReady, isIframeReady: false });
    const frame = screen.getByTitle("CV Preview") as HTMLIFrameElement;
    const toFrame = jest.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => undefined);

    act(() => {
      window.dispatchEvent(new MessageEvent("message", { data: { type: "READY", payload: { timestamp: 1 } }, origin: window.origin }));
    });
    const iframeId = toFrame.mock.calls.find(([message]) => (message as { type: string }).type === "INIT")![0].payload
      .iframeId;
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", { data: { type: "FIT_ZOOM", payload: { zoom: 0.72 }, iframeId }, origin: window.origin })
      );
    });

    expect(onIframeReady).toHaveBeenCalled();
    expect(onFitZoom).toHaveBeenCalledWith(0.72);
  });
});
