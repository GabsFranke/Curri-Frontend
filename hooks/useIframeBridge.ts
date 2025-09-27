import { RefObject, useCallback, useEffect, useMemo } from "react";

// Define specific payload types for each message type
interface InitPayload {
  iframeId: string;
  enableInlineEdit?: boolean;
}

interface ContentChangePayload {
  [key: string]: unknown;
}

interface ContentUpdatePayload {
  content: string;
}

interface StyleChangePayload {
  styles: Partial<Record<string, string>>;
}

interface ReadyPayload {
  timestamp: number;
}

interface ErrorPayload {
  message: string;
}

interface PageCountPayload {
  totalPages: number;
}

interface PageNavigationPayload {
  currentPage: number;
}

interface InlineEditTogglePayload {
  enabled: boolean;
}

// Create a discriminated union for iframe messages
export type IframeMessage =
  | { type: "INIT"; payload: InitPayload }
  | { type: "CONTENT_CHANGE"; payload: ContentChangePayload }
  | { type: "CONTENT_UPDATE"; payload: ContentUpdatePayload }
  | { type: "STYLE_CHANGE"; payload: StyleChangePayload }
  | { type: "READY"; payload: ReadyPayload }
  | { type: "ERROR"; payload: ErrorPayload }
  | { type: "PAGE_COUNT"; payload: PageCountPayload }
  | { type: "PAGE_NAVIGATION"; payload: PageNavigationPayload }
  | { type: "INLINE_EDIT_TOGGLE"; payload: InlineEditTogglePayload };

/**
 * Callback types for iframe communication
 */
export type ContentChangeCallback = (content: ContentChangePayload) => void;
export type StyleChangeCallback = (
  styles: Partial<Record<string, string>>
) => void;
export type PageCountCallback = (totalPages: number) => void;
export type ErrorCallback = (error: string) => void;
export type ReadyCallback = () => void;

export interface UseIframeBridgeOptions {
  enableInlineEdit?: boolean; // Not directly used by the hook, but for the script generator
  onContentChange?: ContentChangeCallback;
  onStyleChange?: StyleChangeCallback;
  onPageCount?: PageCountCallback;
  onError?: ErrorCallback;
  onReady?: ReadyCallback;
}

export const useIframeBridge = (
  iframeRef: RefObject<HTMLIFrameElement | null>,
  options: UseIframeBridgeOptions
) => {
  const { onContentChange, onStyleChange, onPageCount, onError, onReady } =
    options;

  const iframeId = useMemo(
    () => `iframe-${Math.random().toString(36).substr(2, 9)}`,
    []
  );

  const sendMessage = useCallback(
    (message: IframeMessage): boolean => {
      if (!iframeRef.current || !iframeRef.current.contentWindow) {
        return false;
      }

      try {
        iframeRef.current.contentWindow.postMessage(message, window.origin);
        return true;
      } catch (error) {
        console.error("Failed to send message to iframe:", error);
        return false;
      }
    },
    [iframeRef]
  );

  const handleMessage = useCallback(
    (event: MessageEvent<IframeMessage>) => {
      if (event.origin !== window.origin) return;

      // Allow READY messages without iframeId check (they don't have one yet)
      if (event.data.type === "READY") {
        // READY messages are allowed without iframeId validation
      } else if (event.data.type === "INIT") {
        // INIT messages are sent to the iframe, so they don't need to be validated here
      } else if (
        !("payload" in event.data) ||
        event.data.payload === null ||
        !("iframeId" in event.data) || // Check for iframeId on the event data itself
        event.data.iframeId !== iframeId
      ) {
        return;
      }

      switch (event.data.type) {
        case "READY":
          if (onReady) {
            sendMessage({
              type: "INIT",
              payload: {
                iframeId,
                enableInlineEdit: options.enableInlineEdit,
              },
            });
            onReady();
          }
          break;
        case "CONTENT_CHANGE":
          if (onContentChange) {
            onContentChange(event.data.payload);
          }
          break;
        case "STYLE_CHANGE":
          if (onStyleChange) {
            onStyleChange(event.data.payload.styles);
          }
          break;
        case "PAGE_COUNT":
          if (onPageCount) {
            onPageCount(event.data.payload.totalPages);
          }
          break;
        case "ERROR":
          if (onError) {
            onError(event.data.payload.message);
          }
          break;
        default:
          break;
      }
    },
    [
      onContentChange,
      onStyleChange,
      onPageCount,
      onError,
      onReady,
      iframeId,
      options.enableInlineEdit,
      sendMessage,
    ]
  );

  useEffect(() => {
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [handleMessage]);

  const sendStyleUpdate = useCallback(
    (styles: Record<string, string>): boolean => {
      return sendMessage({
        type: "STYLE_CHANGE",
        payload: { styles },
      });
    },
    [sendMessage]
  );

  const sendContentUpdate = useCallback(
    (content: string): boolean => {
      return sendMessage({
        type: "CONTENT_UPDATE",
        payload: { content },
      });
    },
    [sendMessage]
  );

  const sendPageNavigation = useCallback(
    (currentPage: number): boolean => {
      return sendMessage({
        type: "PAGE_NAVIGATION",
        payload: { currentPage },
      });
    },
    [sendMessage]
  );

  const sendInlineEditToggle = useCallback(
    (enabled: boolean): boolean => {
      return sendMessage({
        type: "INLINE_EDIT_TOGGLE",
        payload: { enabled },
      });
    },
    [sendMessage]
  );

  const generateIframeHTML = useCallback((): string => {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <title>CV Preview</title>
          <script src="/iframe-controller.js" defer></script>
        </head>
        <body>
          <div class="a4-page">
            <div class="a4-content">
              <div id="cv-content"></div>
            </div>
          </div>
        </body>
      </html>
    `;
  }, []);

  return {
    sendStyleUpdate,
    sendContentUpdate,
    sendPageNavigation,
    sendInlineEditToggle,
    generateIframeHTML,
  };
};
