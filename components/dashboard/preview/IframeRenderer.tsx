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
import { useIframeBridge, type ElementClickCallback } from "@/hooks/useIframeBridge";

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
  onElementClick,
  onEditSave,
  onEditCancel,
  onContainerHover,
  onContainerLeave,
}) => {
  const theme = useTheme();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Track saving state locally since it's specific to this component's async operations
  const [isSaving, setIsSaving] = useState(false);

  // Track iframe visibility for fade-in effect
  const [iframeVisible, setIframeVisible] = useState(false);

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
    onElementClick,
    onEditSave,
    onEditCancel,
    onContainerHover,
    onContainerLeave,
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

  // Cleanup timeouts on unmount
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
    // IMPORTANT: Order matters! base-styles must come BEFORE generated-styles
    // so that generated-styles can override the base template values
    const stylesPayload: Record<string, string> = {
      "font-imports": StyleGenerator.generateFontImports(styles),
      "a4-constraints": StyleGenerator.generateA4ConstraintCSS(styles),
      "base-styles": baseCSS, // Base template styles (lower priority)
      "generated-styles": StyleGenerator.generateCSS(styles), // Generated overrides (higher priority)
      "inline-editor-styles": StyleGenerator.generateInlineEditCSS(
        enableInlineEdit,
        theme.palette.primary.main
      ),
      "page-break-styles": StyleGenerator.generatePageBreakCSS(showPageBreaks),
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
    theme.palette.primary.main,
  ]);

  // Send content updates to iframe when renderedHtml changes
  useEffect(() => {
    if (isIframeReady && iframeRef.current && renderedHtml) {
      // Use a small delay to ensure iframe is ready to receive content
      // This helps prevent race conditions when switching templates rapidly
      const timeoutId = setTimeout(() => {
        sendContentUpdate(renderedHtml);
        // Fade in the iframe after content is loaded
        setTimeout(() => setIframeVisible(true), 50);
      }, 10);

      return () => clearTimeout(timeoutId);
    }
  }, [renderedHtml, isIframeReady, sendContentUpdate]);

  // Reset visibility when component mounts
  useEffect(() => {
    setIframeVisible(false);
  }, []);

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
        bgcolor: "background.default",
        overflow: "auto",
      }}
    >
      <iframe
        ref={iframeRef}
        srcDoc={iframeContent}
        title={`${isTemplate ? "Template" : "CV"} Preview`}
        style={{
          width: "100%",
          height: "100%",
          border: "none",
          backgroundColor: theme.palette.background.paper,
          opacity: iframeVisible ? 1 : 0,
          transition: "opacity 0.2s ease-in-out",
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

      {/* Floating Save Changes Button: not primary, the page's toolbar has the one primary action */}
      {isDirty && (
        <Fab
          onClick={handleSaveChanges}
          disabled={isSaving}
          sx={(theme) => ({
            position: "absolute",
            bottom: 24,
            right: 24,
            zIndex: 1000,
            color: "text.primary",
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
            boxShadow: theme.tokens.shadow.lg,
            "&:hover": {
              bgcolor: "background.alternate",
            },
          })}
          aria-label="Save changes"
        >
          <SaveIcon />
        </Fab>
      )}
    </Box>
  );
};

export default IframeRenderer;
