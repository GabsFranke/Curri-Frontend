"use client";

import { useTranslations } from "next-intl";
import React, {
  useRef,
  useEffect,
  useMemo,
  useCallback,
  useState,
  useSyncExternalStore,
} from "react";
import { Box, useTheme } from "@mui/material";
import { StyleVariables } from "@/types/style.types";
import { usePrefersReducedMotion } from "@/lib/motion";
import type { ZoomLevel } from "@/store/cvPreviewStore";
import type { ScenePictures } from "@/lib/scenes/sceneHost";
import { StyleGenerator, type PageTheme } from "./StyleGenerator";
import {
  useIframeBridge,
  type ElementClickCallback,
  type FitZoomCallback,
  type PhotoClickCallback,
} from "@/hooks/useIframeBridge";

interface IframeRendererProps {
  /** Rendered HTML content to display */
  renderedHtml: string;
  /** The 3D pictures the browser drew, sent to the page whenever they change and when it becomes ready. */
  scenePictures?: ScenePictures | null;
  /** Style variables to apply */
  styles: StyleVariables;
  /** Style revision for reactivity tracking */
  styleRevision?: number;
  /** Base CSS from template */
  baseCSS: string;
  /** Additional CSS to inject */
  additionalCSS: string;
  /** Zoom level */
  zoomLevel: ZoomLevel;
  /** Current page number */
  currentPage: number;
  /** Whether to show page break indicators */
  showPageBreaks: boolean;
  /** Whether inline editing is enabled */
  enableInlineEdit: boolean;
  /**
   * What stands where the page will be (a `PagePlaceholder`) until the page has laid out. The frame
   * mounts at once behind it and fades in over it; it is removed after the fade.
   */
  placeholder?: React.ReactNode;
  /** Whether this is a template preview */
  isTemplate: boolean;
  /** Whether iframe is ready */
  isIframeReady: boolean;
  /** Callback when iframe is ready */
  onIframeReady: () => void;
  /** Callback when content changes through inline editing */
  onContentChange?: (content: Partial<Record<string, unknown>>) => void;
  /** Callback when styles change */
  onStyleChange?: (styles: Partial<Record<string, unknown>>) => void;
  /** Callback when page count changes */
  onPageCountChange?: (totalPages: number) => void;
  /** Callback when error occurs */
  onError?: (error: string) => void;
  /** Callback when iframe is reset */
  onIframeReset?: () => void;
  /** Callback when iframe is loaded */
  onIframeLoad?: () => void;
  /** The page measured the zoom that fits its width (the default zoom). */
  onFitZoom?: FitZoomCallback;
  /** Iframe event handlers for inline editing */
  onElementHover?: (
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
  onElementLeave?: () => void;
  onContainerHover?: (
    elementId: string,
    bounds: { x: number; y: number; width: number; height: number },
    viewport?: {
      width: number;
      height: number;
      scrollX: number;
      scrollY: number;
    }
  ) => void;
  onContainerLeave?: () => void;
  onElementDoubleClick?: (elementId: string) => void;
  onElementClick?: ElementClickCallback;
  /** A click on the photo spot (add, replace or remove the photo). */
  onPhotoClick?: PhotoClickCallback;
  onEditSave?: (elementId: string, content: string, unchanged?: boolean) => void;
  onEditCancel?: (elementId: string) => void;
}

const subscribeToNothing = () => () => {};

/** The frame fades in at the latest this long after its content was sent, even if no PAGE_COUNT comes. */
export const REVEAL_CAP_MS = 1500;

export const IframeRenderer: React.FC<IframeRendererProps> = ({
  renderedHtml,
  scenePictures,
  styles,
  styleRevision,
  baseCSS,
  additionalCSS,
  zoomLevel,
  currentPage,
  showPageBreaks,
  enableInlineEdit,
  isTemplate,
  placeholder,
  isIframeReady,
  onIframeReady,
  onContentChange,
  onStyleChange,
  onPageCountChange,
  onError,
  onIframeReset,
  onIframeLoad,
  onFitZoom,
  onElementHover,
  onElementLeave,
  onElementDoubleClick,
  onElementClick,
  onPhotoClick,
  onEditSave,
  onEditCancel,
  onContainerHover,
  onContainerLeave,
}) => {
  const t = useTranslations("cv.preview");
  const theme = useTheme();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const reducedMotion = usePrefersReducedMotion();
  // The frame fades in over the placeholder once the page has laid out; the placeholder goes after the fade.
  const [iframeVisible, setIframeVisible] = useState(false);
  const [placeholderGone, setPlaceholderGone] = useState(false);
  const contentSentRef = useRef(false);
  const capTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The frame's PAGE_COUNT after its content landed is the reveal: it comes after pagination, with the
  // fonts loaded. Earlier ones (the empty frame's) do not count.
  const handlePageCount = useCallback(
    (totalPages: number, settled?: boolean) => {
      if (settled && contentSentRef.current) setIframeVisible(true);
      onPageCountChange?.(totalPages);
    },
    [onPageCountChange]
  );

  // Performance optimization refs
  const throttleTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdateRef = useRef<number>(0);
  const pendingStyleUpdateRef = useRef<{
    styles: Record<string, string>;
    stylesVersion: number | string;
  } | null>(null);

  const {
    sendStyleUpdate,
    sendContentUpdate,
    sendPageNavigation,
    sendInlineEditToggle,
    sendScenes,
    generateIframeHTML,
  } = useIframeBridge(iframeRef, {
    enableInlineEdit,
    onContentChange,
    onStyleChange,
    onPageCount: handlePageCount,
    onError,
    onReady: onIframeReady,
    onElementHover,
    onElementLeave,
    onElementDoubleClick,
    onElementClick,
    onPhotoClick,
    onEditSave,
    onEditCancel,
    onContainerHover,
    onContainerLeave,
    onFitZoom,
  });

  // The sheets and the overlays on the paper take their colours and motion from the theme.
  const pageTheme = useMemo<PageTheme>(
    () => ({
      paper: theme.tokens.paper,
      motion: theme.tokens.motion,
      canvas: theme.palette.background.default,
      canvasMuted: theme.palette.text.secondary,
      accent: theme.palette.primary.main,
      shadow: theme.tokens.shadow.lg,
      scrollbarThumb: theme.palette.text.disabled,
      scrollbarThumbHover: theme.palette.text.secondary,
    }),
    [theme]
  );

  // Throttled style update function for better performance
  const sendThrottledStyleUpdate = useCallback(
    (styles: Record<string, string>, stylesVersion: number | string) => {
      const now = Date.now();
      const timeSinceLastUpdate = now - lastUpdateRef.current;
      const THROTTLE_MS = 16; // ~60fps throttling

      // Store pending update
      pendingStyleUpdateRef.current = { styles, stylesVersion };

      // If enough time has passed, send immediately
      if (timeSinceLastUpdate >= THROTTLE_MS) {
        if (iframeRef.current) {
          sendStyleUpdate(styles);
          lastUpdateRef.current = now;
          pendingStyleUpdateRef.current = null;
        }
      } else {
        // Clear existing timeout and schedule new one
        if (throttleTimeoutRef.current) {
          clearTimeout(throttleTimeoutRef.current);
        }

        throttleTimeoutRef.current = setTimeout(() => {
          const pending = pendingStyleUpdateRef.current;
          if (pending && iframeRef.current) {
            sendStyleUpdate(pending.styles);
            lastUpdateRef.current = Date.now();
            pendingStyleUpdateRef.current = null;
          }
        }, THROTTLE_MS - timeSinceLastUpdate);
      }
    },
    [sendStyleUpdate]
  );

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (throttleTimeoutRef.current) {
        clearTimeout(throttleTimeoutRef.current);
      }
      if (capTimerRef.current) clearTimeout(capTimerRef.current);
    };
  }, []);

  // Create a version key for style changes using styleRevision or fallback hash
  const stylesVersion = useMemo(() => {
    // Prefer styleRevision if provided, otherwise use content hash
    return styleRevision !== undefined
      ? styleRevision
      : JSON.stringify(styles).length;
  }, [styles, styleRevision]);

  // Send style updates to iframe when styles change (throttled)
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current) return;

    // Generate complete CSS with all dynamic styles and additional CSS
    // IMPORTANT: Order matters! base-styles must come BEFORE generated-styles
    // so that generated-styles can override the base template values
    const stylesPayload: Record<string, string> = {
      "font-imports": StyleGenerator.generateFontImports(styles),
      "a4-constraints": StyleGenerator.generateA4ConstraintCSS(styles),
      "base-styles": baseCSS, // Base template styles (lower priority)
      "generated-styles": StyleGenerator.generateCSS(styles), // Generated overrides (higher priority)
      "inline-editor-styles": StyleGenerator.generateInlineEditCSS(enableInlineEdit),
      "page-break-styles": StyleGenerator.generatePageBreakCSS(showPageBreaks, pageTheme),
      "scrollbar-styles": StyleGenerator.generateScrollbarCSS(pageTheme),
      "zoom-styles": StyleGenerator.generateZoomCSS(zoomLevel),
      "additional-styles": additionalCSS,
    };

    sendThrottledStyleUpdate(stylesPayload, stylesVersion);
  }, [
    stylesVersion,
    baseCSS,
    additionalCSS,
    zoomLevel, // Add zoomLevel dependency
    isIframeReady,
    sendThrottledStyleUpdate,
    styles,
    enableInlineEdit,
    showPageBreaks,
    pageTheme,
  ]);

  // Send content updates to iframe when renderedHtml changes
  useEffect(() => {
    if (isIframeReady && iframeRef.current && renderedHtml) {
      // Kept: a render that follows within a moment replaces this one, so switching templates
      // rapidly sends one page, not each. The fade-in no longer waits on a timer: see handlePageCount.
      const timeoutId = setTimeout(() => {
        sendContentUpdate(renderedHtml);
        contentSentRef.current = true;
        // PAGE_COUNT reveals the page; this only makes sure a frame that never sends one cannot stick.
        if (!capTimerRef.current) capTimerRef.current = setTimeout(() => setIframeVisible(true), REVEAL_CAP_MS);
      }, 10);

      return () => clearTimeout(timeoutId);
    }
  }, [renderedHtml, isIframeReady, sendContentUpdate]);

  // The placeholder stays under the frame while it fades in, then goes (at once under reduced motion).
  useEffect(() => {
    if (!iframeVisible) return;
    const timer = setTimeout(() => setPlaceholderGone(true), reducedMotion ? 0 : theme.tokens.motion.base + 50);
    return () => clearTimeout(timer);
  }, [iframeVisible, reducedMotion, theme.tokens.motion.base]);

  // The page keeps the pictures and puts them in again after each content update.
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current || !scenePictures) return;
    sendScenes(scenePictures);
  }, [scenePictures, isIframeReady, sendScenes]);

  // Send page navigation to iframe when currentPage changes
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current) return;

    sendPageNavigation(currentPage);
  }, [currentPage, isIframeReady, sendPageNavigation]);

  // Send inline edit toggle to iframe when enableInlineEdit changes
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current) return;

    sendInlineEditToggle(enableInlineEdit);
  }, [enableInlineEdit, isIframeReady, sendInlineEditToggle]);

  // Create stable iframe content WITHOUT renderedHtml or baseCSS dependency
  // The frame's CSP names the app's origin, which only the browser knows. On the
  // server it is null and no frame is rendered (a frame without the CSP is not an
  // option); hydration uses the same null snapshot, so nothing mismatches.
  const origin = useSyncExternalStore(
    subscribeToNothing,
    () => window.location.origin,
    () => null
  );
  const stableIframeContent = useMemo(() => {
    return origin === null ? null : generateIframeHTML(origin);
  }, [generateIframeHTML, origin]);

  // Use stable iframe content (no renderedHtml dependency)
  const iframeContent = stableIframeContent;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        flexGrow: 1,
        position: "relative",
        bgcolor: "background.default",
        overflow: "auto",
      }}
    >
      {!placeholderGone && placeholder}
      {iframeContent !== null && <iframe
        ref={iframeRef}
        srcDoc={iframeContent}
        title={isTemplate ? t("templateFrameTitle") : t("cvFrameTitle")}
        style={{
          width: "100%",
          height: "100%",
          border: "none",
          backgroundColor: theme.palette.background.default,
          // Positioned, so it paints over the placeholder behind it
          position: "relative",
          opacity: iframeVisible ? 1 : 0,
          transition: reducedMotion ? "none" : `opacity ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
        }}
        sandbox="allow-scripts"
        onLoad={() => {
          if (onIframeReset) {
            onIframeReset();
          }
          if (onIframeLoad) {
            onIframeLoad();
          }
        }}
      />}
    </Box>
  );
};

export default IframeRenderer;
