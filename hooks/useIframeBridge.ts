import { RefObject, useCallback, useEffect, useMemo } from "react";
import type { ScenePictures } from "@/lib/scenes/sceneHost";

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
  /** The content is laid out on the sheets and its fonts have loaded. */
  settled?: boolean;
}

interface PageNavigationPayload {
  currentPage: number;
}

interface InlineEditTogglePayload {
  enabled: boolean;
}

export interface ElementHoverPayload {
  elementId: string;
  isDeletable?: boolean;
  deletableElementId?: string;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  viewport?: {
    width: number;
    height: number;
    scrollX: number;
    scrollY: number;
  };
}

interface ElementLeavePayload {
  timestamp?: number; // Optional timestamp for element leave events
}

interface ElementDoubleClickPayload {
  elementId: string;
}

interface EditModeTogglePayload {
  elementId: string;
  enabled: boolean;
  /** The element arrives with the next content update (an added bullet). */
  pending?: boolean;
}

interface EditSavePayload {
  elementId: string;
  content: string;
  /** The text is as it was when the edit started: nothing to save. */
  unchanged?: boolean;
}

interface EditCancelPayload {
  elementId: string;
}

/** A click on the photo spot: where it is, and whether the page holds the user's photo (not the placeholder). */
export interface PhotoClickPayload {
  bounds: { x: number; y: number; width: number; height: number };
  hasPhoto: boolean;
}

/** A line Curri rewrote, drawn on the page with its old text (the CV holds the new one). */
export interface PageSuggestion {
  path: string;
  before: string;
}

/** A line Curri is rewriting (it shimmers and can't be edited), or whose rewrite failed (a message and Retry). */
export interface PageRewrite {
  path: string;
  status: "pending" | "error";
  message?: string;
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
  | { type: "INLINE_EDIT_TOGGLE"; payload: InlineEditTogglePayload }
  | { type: "ELEMENT_HOVER"; payload: ElementHoverPayload }
  | { type: "ELEMENT_LEAVE"; payload: ElementLeavePayload }
  | { type: "CONTAINER_HOVER"; payload: ElementHoverPayload }
  | { type: "CONTAINER_LEAVE"; payload: Record<string, never> }
  | { type: "ELEMENT_DOUBLE_CLICK"; payload: ElementDoubleClickPayload }
  | { type: "ELEMENT_CLICK"; payload: ElementHoverPayload }
  | { type: "PHOTO_CLICK"; payload: PhotoClickPayload }
  | { type: "SUGGESTIONS"; payload: { items: PageSuggestion[]; canUndo: boolean } }
  | { type: "SUGGESTION_ACTION"; payload: { path: string; action: "accept" | "undo" } }
  | { type: "WRITING"; payload: { active: boolean; keywords: string[] } }
  | { type: "REWRITES"; payload: { items: PageRewrite[] } }
  | { type: "REWRITE_ACTION"; payload: { path: string; action: "retry" } }
  | { type: "SCENES"; payload: { pictures: ScenePictures } }
  | { type: "EDIT_BLOCKED"; payload: { elementId: string } }
  | { type: "FIT_ZOOM"; payload: { zoom: number } }
  | { type: "PAGE_SCROLL"; payload: { dx: number; dy: number } }
  | { type: "EDIT_MODE_TOGGLE"; payload: EditModeTogglePayload }
  | { type: "EDIT_SAVE"; payload: EditSavePayload }
  | { type: "EDIT_CANCEL"; payload: EditCancelPayload }
  | { type: "EDIT_TAB"; payload: { elementId: string } }
  | { type: "TOOLBAR_MOUSE_ENTER"; payload: Record<string, never> }
  | { type: "TOOLBAR_MOUSE_LEAVE"; payload: Record<string, never> }
  | { type: "TRIGGER_SAVE"; payload: { elementId: string } };

/**
 * Callback types for iframe communication
 */
export type ContentChangeCallback = (content: ContentChangePayload) => void;
export type StyleChangeCallback = (
  styles: Partial<Record<string, string>>
) => void;
export type PageCountCallback = (totalPages: number, settled?: boolean) => void;
export type ErrorCallback = (error: string) => void;
export type ReadyCallback = () => void;
export type ElementHoverCallback = (
  elementId: string,
  bounds: { x: number; y: number; width: number; height: number },
  viewport?: {
    width: number;
    height: number;
    scrollX: number;
    scrollY: number;
  },
  isDeletable?: boolean,
  deletableElementId?: string
) => void;
export type ElementLeaveCallback = () => void;
export type ElementDoubleClickCallback = (elementId: string) => void;
/** A click on an editable element: edit it in place. */
export type ElementClickCallback = (payload: ElementHoverPayload) => void;
/** A click on the photo spot: add, replace or remove the photo. */
export type PhotoClickCallback = (payload: PhotoClickPayload) => void;
export type EditSaveCallback = (elementId: string, content: string, unchanged?: boolean) => void;
export type EditCancelCallback = (elementId: string) => void;
export type FitZoomCallback = (zoom: number) => void;

export interface UseIframeBridgeOptions {
  enableInlineEdit?: boolean; // Not directly used by the hook, but for the script generator
  onContentChange?: ContentChangeCallback;
  onStyleChange?: StyleChangeCallback;
  onPageCount?: PageCountCallback;
  onError?: ErrorCallback;
  onReady?: ReadyCallback;
  onElementHover?: ElementHoverCallback;
  onElementLeave?: ElementLeaveCallback;
  onContainerHover?: ElementHoverCallback;
  onContainerLeave?: ElementLeaveCallback;
  onElementDoubleClick?: ElementDoubleClickCallback;
  onElementClick?: ElementClickCallback;
  onPhotoClick?: PhotoClickCallback;
  onEditSave?: EditSaveCallback;
  onEditCancel?: EditCancelCallback;
  /** The page measured the zoom that fits its width. */
  onFitZoom?: FitZoomCallback;
}

export const useIframeBridge = (
  iframeRef: RefObject<HTMLIFrameElement | null>,
  options: UseIframeBridgeOptions
) => {
  const {
    onContentChange,
    onStyleChange,
    onPageCount,
    onError,
    onReady,
    onElementHover,
    onElementLeave,
    onContainerHover,
    onContainerLeave,
    onElementDoubleClick,
    onElementClick,
    onPhotoClick,
    onEditSave,
    onEditCancel,
    onFitZoom,
  } = options;

  const iframeId = useMemo(
    () => `iframe-${Math.random().toString(36).substring(2, 11)}`,
    []
  );

  const sendMessage = useCallback(
    (message: IframeMessage): boolean => {
      if (!iframeRef.current || !iframeRef.current.contentWindow) {
        return false;
      }

      try {
        // The sandboxed frame has an opaque origin, so no other target matches.
        iframeRef.current.contentWindow.postMessage(message, "*");
        return true;
      } catch (_error) {
        return false;
      }
    },
    [iframeRef]
  );

  const handleMessage = useCallback(
    (event: MessageEvent<IframeMessage>) => {
      // The frame's origin is opaque ("null"), so the source is what identifies it.
      if (
        !iframeRef.current?.contentWindow ||
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }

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
            onPageCount(event.data.payload.totalPages, event.data.payload.settled);
          }
          break;
        case "ERROR":
          if (onError) {
            onError(event.data.payload.message);
          }
          break;
        case "ELEMENT_HOVER":
          if (onElementHover) {
            const {
              elementId,
              bounds,
              viewport,
              isDeletable,
              deletableElementId,
            } = event.data.payload;
            onElementHover(
              elementId,
              bounds,
              viewport,
              isDeletable,
              deletableElementId
            );
          }
          break;
        case "ELEMENT_LEAVE":
          if (onElementLeave) {
            onElementLeave();
          }
          break;
        case "CONTAINER_HOVER":
          if (onContainerHover) {
            const { elementId, bounds, viewport } = event.data.payload;
            onContainerHover(elementId, bounds, viewport);
          }
          break;
        case "CONTAINER_LEAVE":
          if (onContainerLeave) {
            onContainerLeave();
          }
          break;
        case "ELEMENT_DOUBLE_CLICK":
          if (onElementDoubleClick) {
            onElementDoubleClick(event.data.payload.elementId);
          }
          break;
        case "ELEMENT_CLICK":
          if (onElementClick) {
            onElementClick(event.data.payload);
          }
          break;
        case "PHOTO_CLICK":
          if (onPhotoClick) {
            onPhotoClick(event.data.payload);
          }
          break;
        case "EDIT_SAVE":
          if (onEditSave) {
            const { elementId, content, unchanged } = event.data.payload;
            onEditSave(elementId, content, unchanged === true);
          }
          break;
        case "EDIT_CANCEL":
          if (onEditCancel) {
            onEditCancel(event.data.payload.elementId);
          }
          break;
        case "FIT_ZOOM":
          if (onFitZoom) {
            onFitZoom(event.data.payload.zoom);
          }
          break;
        default:
          break;
      }
    },
    [
      iframeRef,
      onContentChange,
      onStyleChange,
      onPageCount,
      onError,
      onReady,
      onElementHover,
      onElementLeave,
      onContainerHover,
      onContainerLeave,
      onElementDoubleClick,
      onElementClick,
      onPhotoClick,
      onEditSave,
      onEditCancel,
      onFitZoom,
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
      const success = sendMessage({
        type: "CONTENT_UPDATE",
        payload: { content },
      });
      
      if (!success) {
        console.warn('[useIframeBridge] Failed to send content update - iframe may not be ready');
      }
      
      return success;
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
      const result = sendMessage({
        type: "INLINE_EDIT_TOGGLE",
        payload: { enabled },
      });
      return result;
    },
    [sendMessage]
  );

  const sendEditModeToggle = useCallback(
    (elementId: string, enabled: boolean, pending?: boolean): boolean => {
      return sendMessage({
        type: "EDIT_MODE_TOGGLE",
        payload: pending ? { elementId, enabled, pending } : { elementId, enabled },
      });
    },
    [sendMessage]
  );

  /** Asks the iframe to send the edited element's text (EDIT_SAVE). */
  const sendTriggerSave = useCallback(
    (elementId: string): boolean => {
      return sendMessage({ type: "TRIGGER_SAVE", payload: { elementId } });
    },
    [sendMessage]
  );

  /** Draws Curri's rewrites inside their lines, with Accept and Undo (Undo disabled unless `canUndo`). */
  const sendSuggestions = useCallback(
    (items: PageSuggestion[], canUndo: boolean): boolean => {
      return sendMessage({ type: "SUGGESTIONS", payload: { items, canUndo } });
    },
    [sendMessage]
  );

  /** Curri is writing the CV (its sections still to come shimmer); `keywords` are marked on the page. */
  const sendWriting = useCallback(
    (active: boolean, keywords: string[]): boolean => {
      return sendMessage({ type: "WRITING", payload: { active, keywords } });
    },
    [sendMessage]
  );

  /** The lines Curri is rewriting, and the ones whose rewrite failed. */
  const sendRewrites = useCallback(
    (items: PageRewrite[]): boolean => {
      return sendMessage({ type: "REWRITES", payload: { items } });
    },
    [sendMessage]
  );

  /** The 3D pictures the browser drew; the page puts them in its scene spots, and again after each content update. */
  const sendScenes = useCallback(
    (pictures: ScenePictures): boolean => {
      return sendMessage({ type: "SCENES", payload: { pictures } });
    },
    [sendMessage]
  );

  /**
   * The frame's document. `origin` is the app's own: inside the sandbox's opaque
   * origin 'self' matches nothing, so the controller is named by its full URL.
   * Scripts: that file only. Images: data: only, so nothing can send the CV out.
   */
  const generateIframeHTML = useCallback((origin: string): string => {
    const csp = [
      "default-src 'none'",
      `script-src ${origin}/iframe-controller.js`,
      "style-src 'unsafe-inline' https://fonts.googleapis.com",
      "font-src https://fonts.gstatic.com data:",
      "img-src data:",
      "connect-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
    ].join("; ");
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta http-equiv="Content-Security-Policy" content="${csp}">
          <title>CV Preview</title>
          <script src="${origin}/iframe-controller.js" defer></script>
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
    sendEditModeToggle,
    sendTriggerSave,
    sendSuggestions,
    sendWriting,
    sendRewrites,
    sendScenes,
    generateIframeHTML,
  };
};
