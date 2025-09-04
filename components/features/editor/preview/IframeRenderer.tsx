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
import { IStyleVariables } from "@/types/style.types";
import { ZoomLevel } from "./PreviewToolbar";
import { StyleGenerator } from "./StyleGenerator";
import { InlineEditor, InlineEditorOptions } from "./InlineEditor";

interface IframeRendererProps {
  /** Rendered HTML content to display */
  renderedHtml: string;
  /** Style variables to apply */
  styles: IStyleVariables;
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
}

export const IframeRenderer: React.FC<IframeRendererProps> = ({
  renderedHtml,
  styles,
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
}) => {
  const theme = useTheme();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // State to track if there are unsaved changes
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Handle content changes with tracking
  const handleContentChange = useCallback(
    (content: Partial<Record<string, unknown>>) => {
      setHasUnsavedChanges(true);
      onContentChange?.(content);
    },
    [onContentChange]
  );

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

    const cleanup = InlineEditor.setupMessageHandler(inlineEditorOptions);
    return cleanup;
  }, [
    enableInlineEdit,
    handleContentChange,
    onStyleChange,
    onPageCountChange,
    onError,
    onIframeReady,
  ]);

  // Send style updates to iframe when styles change
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current) return;

    // Create a temporary ref that TypeScript knows is not null
    const nonNullIframeRef = { current: iframeRef.current };
    InlineEditor.sendStyleUpdate(
      nonNullIframeRef,
      styles as unknown as Record<string, unknown>,
      additionalCSS
    );
  }, [styles, additionalCSS, isIframeReady]);

  // Send page navigation to iframe when currentPage changes
  useEffect(() => {
    if (!isIframeReady || !iframeRef.current) return;

    // Create a temporary ref that TypeScript knows is not null
    const nonNullIframeRef = { current: iframeRef.current };
    InlineEditor.sendPageNavigation(nonNullIframeRef, currentPage);
  }, [currentPage, isIframeReady]);

  // Generate iframe content
  const iframeContent = useMemo(() => {
    if (!renderedHtml) return "";

    const generatedCSS = StyleGenerator.generateCSS(styles);
    const compatibilityCSS = StyleGenerator.generateCompatibilityCSS();
    const inlineEditorCSS = StyleGenerator.generateInlineEditCSS(
      enableInlineEdit,
      theme.palette.primary.main
    );
    const pageBreakCSS = StyleGenerator.generatePageBreakCSS(showPageBreaks);

    // Generate interactive script
    const inlineEditorOptions: InlineEditorOptions = {
      enableInlineEdit,
    };
    const interactiveScript =
      InlineEditor.generateInteractiveScript(inlineEditorOptions);

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>CV Preview</title>
          <style id="generated-styles">
          ${generatedCSS}
          </style>
          <style id="base-styles">
            ${baseCSS}
          </style>
          <style id="css-variable-fixes">
            ${compatibilityCSS}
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
          ${renderedHtml}
          ${interactiveScript}
        </body>
      </html>
    `;
  }, [
    renderedHtml,
    styles,
    baseCSS,
    additionalCSS,
    zoomLevel,
    showPageBreaks,
    enableInlineEdit,
    theme.palette.primary.main,
  ]);

  // Handle iframe load
  const handleIframeLoad = useCallback(() => {
    // Iframe will send ready message when fully loaded
    setTimeout(() => {
      if (!isIframeReady) {
        onIframeReady();
      }
    }, 500);
  }, [isIframeReady, onIframeReady]);

  // Handle save changes
  const handleSaveChanges = useCallback(async () => {
    if (!hasUnsavedChanges) return;

    setIsSaving(true);

    try {
      // TODO: Implement backend integration to save changes
      // This should save the current state of the CV/template to the database
      // await saveContentChanges(currentContent);

      // Simulate API call for now
      await new Promise((resolve) => setTimeout(resolve, 1000));

      console.log("Save changes called - backend integration needed");
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error("Failed to save changes:", error);
      onError?.("Failed to save changes. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }, [hasUnsavedChanges, onError]);

  return (
    <Box sx={{ flex: 1, overflow: "auto", position: "relative" }}>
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
      {enableInlineEdit && hasUnsavedChanges && (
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
