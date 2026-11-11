import React from "react";
import { renderToString } from "react-dom/server";
import { act, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { IframeRenderer, REVEAL_CAP_MS } from "../IframeRenderer";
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
      expect(styles["scrollbar-styles"]).toContain(`background-color: ${theme.palette.text.disabled};`);
      expect(styles["scrollbar-styles"]).toContain(`background-color: ${theme.palette.text.secondary};`);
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

  describe("3D pictures", () => {
    const PNG = { cover: { as: "img" as const, url: "data:image/png;base64,AAAA" } };
    const JPEG = { cover: { as: "img" as const, url: "data:image/jpeg;base64,BBBB" } };
    const toFrame = () => {
      const frame = screen.getByTitle("CV Preview") as HTMLIFrameElement;
      return jest.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => undefined);
    };
    const sceneMessages = (post: jest.SpyInstance) =>
      post.mock.calls.filter(([message]) => message.type === "SCENES").map(([message]) => message.payload);

    it("sends the pictures when the frame becomes ready, and again when they change", () => {
      const view = renderFrame({ isIframeReady: false, scenePictures: PNG });
      const post = toFrame();
      expect(sceneMessages(post)).toEqual([]);

      const rerender = (props: Partial<React.ComponentProps<typeof IframeRenderer>>) =>
        view.rerender(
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
      rerender({ scenePictures: PNG });
      expect(sceneMessages(post)).toEqual([{ pictures: PNG }]);

      rerender({ scenePictures: JPEG });
      expect(sceneMessages(post)).toEqual([{ pictures: PNG }, { pictures: JPEG }]);
    });

    it("sends nothing while there are no pictures", () => {
      const postMessage = jest.fn();
      const getter = jest.spyOn(window.HTMLIFrameElement.prototype, "contentWindow", "get");
      getter.mockReturnValue({ postMessage } as unknown as Window);
      try {
        renderFrame({ scenePictures: null });
        expect(postMessage.mock.calls.filter(([message]) => message.type === "SCENES")).toEqual([]);
      } finally {
        getter.mockRestore();
      }
    });
  });

  it("passes on the zoom the page measured to fit its width", () => {
    const onFitZoom = jest.fn();
    const onIframeReady = jest.fn();
    renderFrame({ onFitZoom, onIframeReady, isIframeReady: false });
    const frame = screen.getByTitle("CV Preview") as HTMLIFrameElement;
    const toFrame = jest.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => undefined);

    // The sandboxed frame has an opaque origin ("null"): the source identifies it, not the origin.
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", { data: { type: "READY", payload: { timestamp: 1 } }, origin: "null", source: frame.contentWindow })
      );
    });
    const iframeId = toFrame.mock.calls.find(([message]) => (message as { type: string }).type === "INIT")![0].payload
      .iframeId;
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: { type: "FIT_ZOOM", payload: { zoom: 0.72 }, iframeId },
          origin: "null",
          source: frame.contentWindow,
        })
      );
    });

    expect(onIframeReady).toHaveBeenCalled();
    expect(onFitZoom).toHaveBeenCalledWith(0.72);
    // The frame's origin is opaque, so the only target that reaches it is "*".
    expect(toFrame.mock.calls.every(([, target]) => (target as unknown) === "*")).toBe(true);
  });

  it("ignores messages from any other source, whatever their origin", () => {
    const onFitZoom = jest.fn();
    const onIframeReady = jest.fn();
    renderFrame({ onFitZoom, onIframeReady, isIframeReady: false });
    const frame = screen.getByTitle("CV Preview") as HTMLIFrameElement;
    const toFrame = jest.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => undefined);
    const other = document.createElement("iframe");
    document.body.appendChild(other);

    const fromOther = (data: unknown, source: MessageEventSource | null, origin: string) =>
      act(() => {
        window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
      });
    const ready = { type: "READY", payload: { timestamp: 1 } };
    fromOther(ready, other.contentWindow, window.origin);
    fromOther(ready, window, window.origin);
    fromOther(ready, null, window.origin);
    expect(onIframeReady).not.toHaveBeenCalled();
    expect(toFrame).not.toHaveBeenCalled();

    // Accepted once from the frame, the same id from another source still does nothing.
    fromOther(ready, frame.contentWindow, "null");
    const iframeId = toFrame.mock.calls.find(([message]) => (message as { type: string }).type === "INIT")![0].payload
      .iframeId;
    fromOther({ type: "FIT_ZOOM", payload: { zoom: 0.5 }, iframeId }, other.contentWindow, window.origin);
    expect(onFitZoom).not.toHaveBeenCalled();
    other.remove();
  });

  it("passes a click on the photo spot from its own frame on, and only from it", () => {
    const onPhotoClick = jest.fn();
    renderFrame({ onPhotoClick, isIframeReady: false });
    const frame = screen.getByTitle("CV Preview") as HTMLIFrameElement;
    const toFrame = jest.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => undefined);
    const other = document.createElement("iframe");
    document.body.appendChild(other);
    const from = (data: unknown, source: MessageEventSource | null) =>
      act(() => {
        window.dispatchEvent(new MessageEvent("message", { data, origin: "null", source }));
      });
    from({ type: "READY", payload: { timestamp: 1 } }, frame.contentWindow);
    const iframeId = toFrame.mock.calls.find(([message]) => (message as { type: string }).type === "INIT")![0].payload
      .iframeId;
    const payload = { bounds: { x: 1, y: 2, width: 72, height: 90 }, hasPhoto: true };

    from({ type: "PHOTO_CLICK", payload, iframeId }, other.contentWindow);
    from({ type: "PHOTO_CLICK", payload, iframeId: "someone-else" }, frame.contentWindow);
    expect(onPhotoClick).not.toHaveBeenCalled();

    from({ type: "PHOTO_CLICK", payload, iframeId }, frame.contentWindow);
    expect(onPhotoClick).toHaveBeenCalledWith(payload);
    other.remove();
  });

  it("sandboxes the frame to scripts only, so the page has no access to the app's origin", () => {
    renderFrame();
    expect(screen.getByTitle("CV Preview").getAttribute("sandbox")).toBe("allow-scripts");
  });

  describe("the frame's content security policy", () => {
    const srcDoc = () => (screen.getByTitle("CV Preview") as HTMLIFrameElement).srcdoc;

    it("comes first in the head, before the controller script, naming the controller by exact URL", () => {
      renderFrame();
      const html = srcDoc();
      const controller = `${window.location.origin}/iframe-controller.js`;

      const meta = html.indexOf('<meta http-equiv="Content-Security-Policy"');
      expect(meta).toBeGreaterThan(html.indexOf("<head>"));
      expect(meta).toBeLessThan(html.indexOf("<title>"));
      expect(meta).toBeLessThan(html.indexOf("<script"));
      expect(html).toContain(`<script src="${controller}" defer></script>`);
      expect(html).toContain(`script-src ${controller};`);
    });

    it("allows no inline or eval script and no way to send data out", () => {
      renderFrame();
      const policy = /content="([^"]*)"/.exec(srcDoc())![1];
      const directive = (name: string) => policy.split("; ").find((part) => part.startsWith(`${name} `));

      expect(directive("script-src")).not.toContain("unsafe");
      expect(directive("default-src")).toBe("default-src 'none'");
      expect(directive("img-src")).toBe("img-src data:");
      expect(directive("connect-src")).toBe("connect-src 'none'");
      expect(directive("form-action")).toBe("form-action 'none'");
      expect(directive("base-uri")).toBe("base-uri 'none'");
    });

    it("is not rendered on the server, where the app's origin is unknown, so a frame never lacks it", () => {
      const html = renderToString(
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
            isIframeReady={false}
            onIframeReady={jest.fn()}
          />
        </ThemeProvider>
      );
      expect(html).not.toContain("<iframe");
    });
  });

  describe("the reveal over the placeholder", () => {
    const SHEET = <div data-testid="sheet" />;
    const frameUi = (props: Partial<React.ComponentProps<typeof IframeRenderer>> = {}) => (
      <ThemeProvider theme={createAppTheme()}>
        <IframeRenderer
          renderedHtml="<p>page</p>"
          styles={STYLES}
          baseCSS=""
          additionalCSS=""
          zoomLevel={1}
          currentPage={1}
          showPageBreaks
          enableInlineEdit={false}
          isTemplate
          placeholder={SHEET}
          isIframeReady
          onIframeReady={jest.fn()}
          {...props}
        />
      </ThemeProvider>
    );
    const opacity = () => (screen.getByTitle("Template Preview") as HTMLIFrameElement).style.opacity;
    const pageCount = (settled: boolean, onFrame: Window, iframeId: string) =>
      act(() => {
        window.dispatchEvent(
          new MessageEvent("message", {
            data: { type: "PAGE_COUNT", payload: { totalPages: 1, settled }, iframeId },
            origin: "null",
            source: onFrame,
          })
        );
      });

    /** Mounts the frame, lets its controller say READY (which gives the frame its id), then makes it ready. */
    const mountReady = (props: Partial<React.ComponentProps<typeof IframeRenderer>> = {}) => {
      const view = render(frameUi({ isIframeReady: false, ...props }));
      const frame = screen.getByTitle("Template Preview") as HTMLIFrameElement;
      const toFrame = jest.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => undefined);
      act(() => {
        window.dispatchEvent(
          new MessageEvent("message", { data: { type: "READY", payload: { timestamp: 1 } }, origin: "null", source: frame.contentWindow })
        );
      });
      const iframeId = toFrame.mock.calls.find(([message]) => (message as { type: string }).type === "INIT")![0].payload
        .iframeId as string;
      view.rerender(frameUi(props));
      return { frame: frame.contentWindow!, iframeId, view };
    };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("shows the sheet and a hidden frame, then fades the frame in on the settled PAGE_COUNT and removes the sheet", () => {
      const { frame, iframeId } = mountReady();
      expect(screen.getByTestId("sheet")).toBeInTheDocument();
      expect(opacity()).toBe("0");

      // The content is sent after a moment; a count before it is the empty frame's, and one that is
      // not settled (fonts still loading) says the page may still move
      pageCount(true, frame, iframeId);
      expect(opacity()).toBe("0");
      act(() => void jest.advanceTimersByTime(10));
      pageCount(false, frame, iframeId);
      expect(opacity()).toBe("0");

      pageCount(true, frame, iframeId);
      expect(opacity()).toBe("1");
      // The sheet stays under the fade, then goes
      expect(screen.getByTestId("sheet")).toBeInTheDocument();
      act(() => void jest.advanceTimersByTime(createAppTheme().tokens.motion.base + 50));
      expect(screen.queryByTestId("sheet")).toBeNull();
    });

    it("fades the frame in after the cap when no PAGE_COUNT ever comes", () => {
      mountReady();
      act(() => void jest.advanceTimersByTime(10 + REVEAL_CAP_MS - 1));
      expect(opacity()).toBe("0");
      act(() => void jest.advanceTimersByTime(1));
      expect(opacity()).toBe("1");
    });

    it("keeps the page on screen when it renders again", () => {
      const { frame, iframeId, view } = mountReady();
      act(() => void jest.advanceTimersByTime(10));
      pageCount(true, frame, iframeId);
      act(() => void jest.advanceTimersByTime(1000));
      expect(screen.queryByTestId("sheet")).toBeNull();

      view.rerender(frameUi({ renderedHtml: "<p>again</p>" }));
      act(() => void jest.advanceTimersByTime(1000));
      expect(opacity()).toBe("1");
    });

    it("removes the sheet at once, with no fade, for a visitor who asks for less motion", () => {
      const matchMedia = window.matchMedia;
      window.matchMedia = jest.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      })) as never;
      try {
        const { frame, iframeId } = mountReady();
        act(() => void jest.advanceTimersByTime(10));
        pageCount(true, frame, iframeId);
        expect((screen.getByTitle("Template Preview") as HTMLIFrameElement).style.transition).toBe("none");
        act(() => void jest.advanceTimersByTime(0));
        expect(screen.queryByTestId("sheet")).toBeNull();
      } finally {
        window.matchMedia = matchMedia;
      }
    });
  });
});
