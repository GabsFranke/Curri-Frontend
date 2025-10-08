"use client";

import React, {
  useRef,
  useEffect,
  useMemo,
  useCallback,
  useState,
} from "react";
import { Box, useTheme, Fab } from "@mui/material";
import { Save as SaveIcon } from "@mui/icons-material";
import { StyleVariables } from "@/types/style.types";
import type { ZoomLevel } from "@/store/cvPreviewStore";
import { StyleGenerator } from "./StyleGenerator";
import { useIframeBridge } from "@/hooks/useIframeBridge";

interface IframeRendererProps {
  /** Rendered HTML content to display */
  renderedHtml: string;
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
  onSave?: () => Promise<void>;
  isDirty?: boolean;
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
  onElementDoubleClick?: (elementId: string) => void;
  onEditSave?: (elementId: string, content: string) => void;
  onEditCancel?: (elementId: string) => void;
}

export const IframeRenderer: React.FC<IframeRendererProps> = ({
  renderedHtml,
  styles,
  styleRevision,
  baseCSS,
  additionalCSS,
  zoomLevel,
  currentPage,
  showPageBreaks,
  enableInlineEdit,
  isTemplate,
  isIframeReady,
  onIframeReady,
  onContentChange,
  onStyleChange,
  onPageCountChange,
  onError,
  onIframeReset,
  onIframeLoad,
  onSave,
  isDirty,
  onElementHover,
  onElementLeave,
  onElementDoubleClick,
  onEditSave,
  onEditCancel,
}) => {
  const theme = useTheme();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Track saving state locally since it's specific to this component's async operations
  const [isSaving, setIsSaving] = useState(false);

  // Performance optimization refs
  const throttleTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdateRef = useRef<number>(0);
  const pendingStyleUpdateRef = useRef<{
    styles: Record<string, string>;
    stylesVersion: number | string;
  } | null>(null);

  // Track the last rendered HTML to detect structural changes (like deletions)
  const lastRenderedHtmlRef = useRef<string>("");

  const {
    sendStyleUpdate,
    sendContentUpdate,
    sendPageNavigation,
    sendInlineEditToggle,
    generateIframeHTML,
  } = useIframeBridge(iframeRef, {
    enableInlineEdit,
    onContentChange,
    onStyleChange,
    onPageCount: onPageCountChange,
    onError,
    onReady: onIframeReady,
    onElementHover,
    onElementLeave,
    onElementDoubleClick,
    onEditSave,
    onEditCancel,
  });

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

  // Cleanup throttle timeout on unmount
  useEffect(() => {
    return () => {
      if (throttleTimeoutRef.current) {
        clearTimeout(throttleTimeoutRef.current);
      }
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
    const stylesPayload: Record<string, string> = {
      "font-imports": StyleGenerator.generateFontImports(styles),
      "a4-constraints": StyleGenerator.generateA4ConstraintCSS(),
      "generated-styles": StyleGenerator.generateCSS(styles),
      "inline-editor-styles": StyleGenerator.generateInlineEditCSS(
        enableInlineEdit,
        theme.palette.primary.main
      ),
      "page-break-styles": StyleGenerator.generatePageBreakCSS(showPageBreaks),
      "base-styles": baseCSS,
      "additional-styles": additionalCSS,
    };

    sendThrottledStyleUpdate(stylesPayload, stylesVersion);
  }, [
    stylesVersion,
    baseCSS, // Add baseCSS dependency
    additionalCSS,
    isIframeReady,
    sendThrottledStyleUpdate,
    styles,
    enableInlineEdit,
    showPageBreaks,
    theme.palette.primary.main,
  ]);

  // Send content updates to iframe when renderedHtml changes
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current || !renderedHtml) {
      return;
    }

    // Check if the renderedHtml has changed from the last known version
    const hasContentChanged = renderedHtml !== lastRenderedHtmlRef.current;

    // Don't send content updates if inline editing is enabled and the document is dirty,
    // UNLESS the content itself has changed (e.g., due to a deletion).
    if (enableInlineEdit && isDirty && !hasContentChanged) {
      return;
    }

    // If content has changed, update the ref and send the update
    if (hasContentChanged) {
      lastRenderedHtmlRef.current = renderedHtml;
      sendContentUpdate(renderedHtml);
    }
  }, [
    renderedHtml,
    isIframeReady,
    enableInlineEdit,
    isDirty,
    sendContentUpdate,
  ]);

  // Send page navigation to iframe when currentPage changes
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current) return;

    sendPageNavigation(currentPage);
  }, [currentPage, isIframeReady, sendPageNavigation]);

  // Send inline edit toggle to iframe when enableInlineEdit changes
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current) return;

    const _ = sendInlineEditToggle(enableInlineEdit);
  }, [enableInlineEdit, isIframeReady, sendInlineEditToggle]);

  // Create stable iframe content WITHOUT renderedHtml or baseCSS dependency
  const stableIframeContent = useMemo(() => {
    return generateIframeHTML();
  }, [generateIframeHTML]);

  // Use stable iframe content (no renderedHtml dependency)
  const iframeContent = stableIframeContent;

  // Add a key prop to force iframe recreation when template changes
  const iframeKey = useMemo(() => {
    return `iframe-${baseCSS ? baseCSS.length : "empty"}`;
  }, [baseCSS]);

  // Handle save changes - only use isDirty prop from parent
  const handleSaveChanges = useCallback(async () => {
    if (!isDirty) {
      return;
    }

    setIsSaving(true);

    try {
      // Call the onSave prop passed down from CVPreview
      if (onSave) await onSave();
      // isDirty state is managed by parent component
    } catch (error) {
      console.error("Failed to save changes:", error);
      if (onError) onError("Failed to save changes. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }, [isDirty, onError, onSave]);

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        flexGrow: 1,
        position: "relative",
      }}
    >
      <iframe
        ref={iframeRef}
        key={iframeKey}
        srcDoc={iframeContent}
        title={`${isTemplate ? "Template" : "CV"} Preview`}
        style={{
          width: `${100 / zoomLevel}%`,
          height: `${100 / zoomLevel}%`,
          border: "none",
          backgroundColor: theme.palette.background.paper,
          transform: `scale(${zoomLevel})`,
          transformOrigin: "top left",
        }}
        sandbox="allow-same-origin allow-scripts"
        onLoad={() => {
          if (onIframeReset) {
            onIframeReset();
          }
          if (onIframeLoad) {
            onIframeLoad();
          }
        }}
      />

      {/* Floating Save Changes Button */}
      {isDirty && (
        <Fab
          color="primary"
          onClick={handleSaveChanges}
          disabled={isSaving}
          sx={{
            position: "absolute",
            bottom: 24,
            right: 24,
            zIndex: 1000,
            boxShadow: 3,
            "&:hover": {
              boxShadow: 6,
            },
          }}
          aria-label="Save changes"
        >
          <SaveIcon />
        </Fab>
      )}
    </Box>
  );
};

export default IframeRenderer;
