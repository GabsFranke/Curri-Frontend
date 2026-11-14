"use client";

import { useLocale, useTranslations } from "next-intl";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Box, Typography, Alert, Button } from "@mui/material";
import { Error as ErrorIcon } from "@mui/icons-material";
import { StyleVariables, Template } from "@/types/style.types";
import { IframeRenderer } from "./IframeRenderer";
import PagePlaceholder from "./PagePlaceholder";
import type { PreviewContent } from "./LivePreview";
import { useTemplatePreviewStore, useTemplatePreviewStoreInstance } from "@/store/templatePreview/TemplatePreviewProvider";
import { selectSample, selectZoom, selectZoomFit } from "@/store/templatePreview/selectors";
import type { SampleSettings } from "@/store/templatePreview/templatePreviewStore";
import { useComposedTemplate } from "@/hooks/useComposedTemplate";
import { useRenderedHtml } from "@/hooks/useRenderedHtml";
import { useScenePictures } from "@/hooks/useScenePictures";
import type { SampleOptions } from "@/lib/api/templates";
import { apiLocale } from "@/lib/i18n/apiLocale";

/** How long styles must stay unchanged before the server renders a template with 3D that the browser cannot draw. */
const STYLE_SETTLE_MS = 400;

/**
 * What the server is asked for: only what the user changed, the rest is its default (and the gallery's
 * images). Outside the default locale the sample is written in `locale`, so that is asked for too.
 */
export const sampleOptions = (sample: SampleSettings, locale: string): SampleOptions | undefined => {
  const options: SampleOptions = {
    ...(apiLocale(locale) ? { locale } : {}),
    ...(sample.persona ? { persona: sample.persona } : {}),
    ...(Object.keys(sample.section_visibility).length > 0 ? { section_visibility: sample.section_visibility } : {}),
    ...(sample.section_order.length > 0 ? { section_order: sample.section_order } : {}),
  };
  return Object.keys(options).length > 0 ? options : undefined;
};

export interface TemplatePreviewContainerProps {
  content: PreviewContent | null;
  styles: StyleVariables;
  styleRevision?: number;
  onContentChange?: (content: Partial<PreviewContent>) => void;
  onStyleChange?: (styles: Partial<StyleVariables>) => void;
  /** The content is still on its way: the frame mounts behind the sheet meanwhile. */
  isLoading?: boolean;
  error?: Error | null;
  additionalCSS?: string;
  /** The best image the browser already has of the page, shown on the sheet until the live page replaces it. */
  placeholderSrc?: string | null;
}

export const TemplatePreviewContainer: React.FC<
  TemplatePreviewContainerProps
> = ({
  content,
  styles,
  styleRevision,
  onContentChange,
  onStyleChange,
  isLoading = false,
  error = null,
  additionalCSS = "",
  placeholderSrc,
}) => {
  const t = useTranslations("cv.preview");
  // Local state for rendering
  // Errors the iframe reports; the server's render error comes from the hook
  const [iframeError, setIframeError] = useState<string | null>(null);
  const [isIframeReady, setIsIframeReady] = useState(false);

  // Get UI state from the TemplatePreviewStore
  const zoomLevel = useTemplatePreviewStore(selectZoom);
  const zoomFit = useTemplatePreviewStore(selectZoomFit);
  const sample = useTemplatePreviewStore(selectSample);
  const locale = useLocale();
  const askedSample = useMemo(() => sampleOptions(sample, locale), [sample, locale]);
  const { setFitZoom } = useTemplatePreviewStoreInstance().getState();

  // Get template ID from content
  const templateId = useMemo(() => {
    if (!content) return null;
    return (content as Template).id || null;
  }, [content]);

  // Fetch composed template using the new hook
  const {
    composedTemplate,
    error: composeFailure,
    mutate: reloadComposed,
  } = useComposedTemplate(templateId);
  // A failed refetch keeps the template in hand (SWR retries on its own): the error replaces the page
  // only when there is nothing to show.
  const compositionError = composedTemplate ? undefined : composeFailure;

  // The server renders, with a persona's sample CV. A template edit or another
  // persona or sections render again; a style change does not. The 3D pictures of a template are
  // drawn by the browser from the style variables on every style change, and the render asks for
  // none (`scenes: false`). When the browser cannot draw them (no WebGL2, a scene error, or a
  // backend that does not send the scene), the server bakes them from the style variables: a style
  // change then renders once, 400 ms after the last one (a slider drag is one render).
  const styleJson = useMemo(() => JSON.stringify(styles), [styles]);
  const [settledStyleJson, setSettledStyleJson] = useState(styleJson);
  useEffect(() => {
    const timer = setTimeout(() => setSettledStyleJson(styleJson), STYLE_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [styleJson]);
  const hasScenes = Boolean(composedTemplate?.has_scenes);
  const { browserScenes, pictures: scenePictures } = useScenePictures(templateId, composedTemplate, styles);
  const serverScenes = hasScenes && !browserScenes;
  const {
    html: renderedHtml,
    error: serverError,
    retry,
  } = useRenderedHtml(
    composedTemplate ? templateId : null,
    null,
    `${composedTemplate?.html ?? ""}|${JSON.stringify(askedSample ?? null)}${serverScenes ? `|${settledStyleJson}` : ""}`,
    undefined,
    askedSample,
    serverScenes ? styles : undefined,
    browserScenes ? false : undefined
  );
  const renderError = serverError ?? iframeError;

  // Every render starts clean: an iframe error belongs to the page it reported on
  useEffect(() => {
    setIframeError(null);
  }, [renderedHtml, serverError]);

  const handleIframeReady = useCallback(() => setIsIframeReady(true), []);
  // Only a real iframe reload resets readiness. The srcDoc is stable, so an
  // HTML change must not reset it: no READY message would ever follow.
  const handleIframeReset = useCallback(() => setIsIframeReady(false), []);
  const handleIframeLoad = useCallback(() => {
    // Kept: the frame's READY can arrive before its load event, and the load resets readiness
    // (`onIframeReset`), so nothing would set it again.
    setTimeout(() => setIsIframeReady(true), 100);
  }, []);
  const handleError = useCallback(
    (errorMessage: string) => setIframeError(errorMessage),
    []
  );
  const handleContentChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onContentChange) onContentChange(changes);
    },
    [onContentChange]
  );
  const handleStyleChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onStyleChange) onStyleChange(changes as Partial<StyleVariables>);
    },
    [onStyleChange]
  );

  // Show error state for any errors
  if (error || compositionError || renderError) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
          height: "100%",
        }}
      >
        <ErrorIcon fontSize="large" sx={{ color: "error.main", mb: 2 }} />
        <Alert
          severity="error"
          sx={{ maxWidth: 600 }}
          action={
            <Button color="inherit" size="small" onClick={compositionError ? reloadComposed : retry}>
              {t("tryAgain")}
            </Button>
          }
        >
          <Typography variant="h6" gutterBottom>
            {t("errorTitle")}
          </Typography>
          <Typography variant="body2">
            {error?.message ||
              compositionError?.message ||
              renderError ||
              t("unexpected")}
          </Typography>
        </Alert>
      </Box>
    );
  }

  if (!content && !isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
          textAlign: "center",
          height: "100%",
        }}
      >
        <Typography variant="h5" gutterBottom sx={{ color: "text.secondary" }}>
          {t("noTemplateTitle")}
        </Typography>
        <Typography variant="body1" sx={{ color: "text.secondary" }}>
          {t("noTemplateText")}
        </Typography>
      </Box>
    );
  }

  return (
    <IframeRenderer
      renderedHtml={renderedHtml}
      scenePictures={scenePictures}
      styles={styles}
      styleRevision={styleRevision}
      baseCSS={composedTemplate?.css ?? ""}
      additionalCSS={additionalCSS}
      zoomLevel={zoomLevel}
      currentPage={1}
      // The same A4 sheets as the CV workspace
      showPageBreaks
      enableInlineEdit={false} // No inline edit in template view
      isTemplate={true}
      // The frame boots behind the sheet while the template, its compose and its render are on the way.
      placeholder={<PagePlaceholder src={placeholderSrc} zoom={zoomFit ? null : zoomLevel} />}
      isIframeReady={isIframeReady}
      onIframeReady={handleIframeReady}
      onContentChange={handleContentChange}
      onStyleChange={handleStyleChange}
      onError={handleError}
      onIframeReset={handleIframeReset}
      onIframeLoad={handleIframeLoad}
      onFitZoom={setFitZoom}
    />
  );
};

export default TemplatePreviewContainer;
