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
import { InlineEditor, InlineEditorOptions } from "./InlineEditor";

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
  onSave?: () => Promise<void>;
  isDirty?: boolean;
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
  onSave,
  isDirty,
}) => {
  const theme = useTheme();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const inlineEditorRef = useRef<InlineEditor | null>(null);

  // Memoize the InlineEditor instance
  const getInlineEditor = useCallback(() => {
    if (!inlineEditorRef.current) {
      inlineEditorRef.current = new InlineEditor();
    }
    return inlineEditorRef.current;
  }, []);

  // Track saving state locally since it's specific to this component's async operations
  const [isSaving, setIsSaving] = useState(false);

  // Performance optimization refs
  const throttleTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdateRef = useRef<number>(0);
  const pendingStyleUpdateRef = useRef<{
    styles: Record<string, unknown>;
    additionalCSS: string;
    stylesVersion: number | string;
  } | null>(null);

  // Handle content changes - delegate tracking to parent component via isDirty prop
  const handleContentChange = useCallback(
    (content: Partial<Record<string, unknown>>) => {
      onContentChange?.(content);
    },
    [onContentChange]
  );

  // Throttled style update function for better performance
  const sendThrottledStyleUpdate = useCallback(
    (
      styles: Record<string, unknown>,
      additionalCSS: string,
      stylesVersion: number | string
    ) => {
      const now = Date.now();
      const timeSinceLastUpdate = now - lastUpdateRef.current;
      const THROTTLE_MS = 16; // ~60fps throttling

      // Store pending update
      pendingStyleUpdateRef.current = { styles, additionalCSS, stylesVersion };

      // If enough time has passed, send immediately
      if (timeSinceLastUpdate >= THROTTLE_MS) {
        if (iframeRef.current) {
          getInlineEditor().sendStyleUpdate(iframeRef, styles, additionalCSS);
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
            getInlineEditor().sendStyleUpdate(
              iframeRef,
              pending.styles,
              pending.additionalCSS
            );
            lastUpdateRef.current = Date.now();
            pendingStyleUpdateRef.current = null;
          }
        }, THROTTLE_MS - timeSinceLastUpdate);
      }
    },
    [getInlineEditor]
  );

  // Cleanup throttle timeout on unmount
  useEffect(() => {
    return () => {
      if (throttleTimeoutRef.current) {
        clearTimeout(throttleTimeoutRef.current);
      }
    };
  }, []);

  // Setup iframe message handling
  useEffect(() => {
    const inlineEditorOptions: InlineEditorOptions = {
      enableInlineEdit,
      onContentChange: handleContentChange,
      onStyleChange,
      onPageCount: onPageCountChange,
      onError,
      onReady: onIframeReady,
    };

    const cleanup = getInlineEditor().setupMessageHandler(inlineEditorOptions);
    return cleanup;
  }, [
    getInlineEditor,
    enableInlineEdit,
    handleContentChange,
    onStyleChange,
    onPageCountChange,
    onError,
    onIframeReady,
  ]);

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
    const generatedCSS = StyleGenerator.generateCSS(styles);
    const a4ConstraintCSS = StyleGenerator.generateA4ConstraintCSS();
    const inlineEditorCSS = StyleGenerator.generateInlineEditCSS(
      enableInlineEdit,
      theme.palette.primary.main
    );
    const pageBreakCSS = StyleGenerator.generatePageBreakCSS(showPageBreaks);
    const combinedAdditionalCSS = `${a4ConstraintCSS}\n${generatedCSS}\n${inlineEditorCSS}\n${pageBreakCSS}\n${additionalCSS}`;

    sendThrottledStyleUpdate(
      {}, // Empty styles object since we're sending everything as CSS
      combinedAdditionalCSS,
      stylesVersion
    );
  }, [
    stylesVersion,
    additionalCSS,
    isIframeReady,
    sendThrottledStyleUpdate,
    styles,
    enableInlineEdit,
    showPageBreaks,
    theme.palette.primary.main,
  ]);

  // Send page navigation to iframe when currentPage changes
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current) return;

    getInlineEditor().sendPageNavigation(iframeRef, currentPage);
  }, [currentPage, isIframeReady, getInlineEditor]);

  // Separate content-only dependencies from style dependencies
  const baseIframeContent = useMemo(
    () => {
      if (!renderedHtml) return "";

      // Initial styles for iframe creation (will be updated via postMessage)
      const generatedCSS = StyleGenerator.generateCSS(styles);
      const inlineEditorCSS = StyleGenerator.generateInlineEditCSS(
        enableInlineEdit,
        theme.palette.primary.main
      );
      const pageBreakCSS = StyleGenerator.generatePageBreakCSS(showPageBreaks);

      // Generate A4 constraint CSS to match PDF output
      const a4ConstraintCSS = StyleGenerator.generateA4ConstraintCSS();

      // Generate interactive script
      const inlineEditorOptions: InlineEditorOptions = {
        enableInlineEdit,
      };
      const interactiveScript =
        getInlineEditor().generateInteractiveScript(inlineEditorOptions);

      // Wrap content in A4 page structure
      const wrappedContent = `
        <div class="a4-page">
          <div class="a4-content">
            ${renderedHtml}
          </div>
        </div>
      `;

      return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>CV Preview</title>
          <style id="a4-constraints">
            ${a4ConstraintCSS}
          </style>
          <style id="generated-styles">
          ${generatedCSS}
          </style>
          <style id="base-styles">
            ${baseCSS}
          </style>
          <style id="additional-styles">
            ${additionalCSS}
          </style>
          <style id="inline-editor-styles">
            ${inlineEditorCSS}
          </style>
          <style id="page-break-styles">
            ${pageBreakCSS}
          </style>
        </head>
        <body>
          ${wrappedContent}
          ${interactiveScript}
        </body>
      </html>
    `;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      renderedHtml, // Only regenerate on content changes
      baseCSS, // Template-specific CSS changes
      showPageBreaks, // UI setting changes
      enableInlineEdit, // UI setting changes
      theme.palette.primary.main, // Theme changes
      additionalCSS,
      getInlineEditor,
    ]
  );

  // Use baseIframeContent as the main content, but still allow for style version tracking
  const iframeContent = baseIframeContent;

  // Handle iframe load
  const handleIframeLoad = useCallback(() => {
    // Iframe will send ready message when fully loaded
    setTimeout(() => {
      if (!isIframeReady) {
        onIframeReady();
      }
    }, 500);
  }, [isIframeReady, onIframeReady]);

  // Handle save changes - only use isDirty prop from parent
  const handleSaveChanges = useCallback(async () => {
    if (!isDirty) return;

    setIsSaving(true);

    try {
      // Call the onSave prop passed down from CVPreview
      await onSave?.();
      // isDirty state is managed by parent component
    } catch (error) {
      console.error("Failed to save changes:", error);
      onError?.("Failed to save changes. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }, [isDirty, onError, onSave]);

  return (
    <Box sx={{ flex: 1, position: "relative", height: "100%" }}>
      <iframe
        ref={iframeRef}
        srcDoc={iframeContent}
        title={`${isTemplate ? "Template" : "CV"} Preview`}
        onLoad={handleIframeLoad}
        style={{
          width: `${100 / zoomLevel}%`,
          height: `${100 / zoomLevel}%`,
          border: "none",
          backgroundColor: theme.palette.background.paper,
          transform: `scale(${zoomLevel})`,
          transformOrigin: "top left",
        }}
        sandbox="allow-same-origin allow-scripts"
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
