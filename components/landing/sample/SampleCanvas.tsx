"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import { markWords } from "@/components/dashboard/cv-workspace/jobKeywords";
import IframeRenderer from "@/components/dashboard/preview/IframeRenderer";
import PagePlaceholder from "@/components/dashboard/preview/PagePlaceholder";
import { useIframeBridge, type ElementClickCallback } from "@/hooks/useIframeBridge";
import { MAX_ZOOM, MIN_ZOOM, stepZoom } from "@/store/cvPreview/types";
import { frameHtml, thumbnailUrl, type PersonaFile, type TemplateFile } from "./sampleFiles";

export interface SampleCanvasProps {
  personId: string;
  /** The language of the sample: where its thumbnails are. */
  locale: string;
  persona: PersonaFile | null;
  /** The template the CV shows; null until its file has loaded. */
  template: TemplateFile | null;
  /** The frame to show: after this many writes; null before the CV exists. */
  frame: number | null;
  /** Curri is writing the CV. */
  writing: boolean;
  /** The CV is finished: its lines can be edited. */
  editable: boolean;
  /** The posting's keywords, marked on the page while Curri writes. */
  keywords: string[];
}

/**
 * The CV view of the workspace: its slim toolbar and the app's own `IframeRenderer`,
 * fed the sample's pre-rendered frames. Curri's writing mode goes to the page through
 * a second bridge on the canvas's frame, as `CVWorkspace` does it, so the page shows
 * its skeleton, reveals each new line and sweeps the keywords in. Once the run is over
 * a click on a line edits it in the page; the edit stays there until the sample starts over.
 */
export default function SampleCanvas({ personId, locale, persona, template, frame, writing, editable, keywords }: SampleCanvasProps) {
  const t = useTranslations("marketing");
  const canvasRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const { sendWriting, sendEditModeToggle } = useIframeBridge(iframeRef, {});
  const syncIframe = useCallback(() => {
    iframeRef.current = canvasRef.current?.querySelector("iframe") ?? null;
  }, []);

  const [pages, setPages] = useState(1);
  const [zoom, setZoom] = useState({ level: 1, fit: true, fitLevel: 1 });
  const marks = useMemo(() => markWords(keywords), [keywords]);

  useEffect(() => {
    syncIframe();
    sendWriting(writing, marks);
  }, [writing, marks, syncIframe, sendWriting]);

  // A new page has no writing mode yet: it is sent once the page says it is ready.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frameElement = canvasRef.current?.querySelector("iframe");
      if (!frameElement || event.source !== frameElement.contentWindow) return;
      if (event.data?.type === "READY") {
        syncIframe();
        sendWriting(writing, marks);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [syncIframe, sendWriting, writing, marks]);

  const html = useMemo(
    () => (template && persona && frame !== null ? frameHtml(template, persona, frame) : ""),
    [template, persona, frame]
  );
  const finished = persona !== null && frame === persona.writes.length;

  const editLine = useCallback<ElementClickCallback>(
    (payload) => {
      syncIframe();
      sendEditModeToggle(payload.elementId, true);
    },
    [syncIframe, sendEditModeToggle]
  );
  const endEdit = useCallback(
    (elementId: string) => {
      syncIframe();
      sendEditModeToggle(elementId, false);
    },
    [syncIframe, sendEditModeToggle]
  );

  const zoomBy = (steps: number) => setZoom((current) => ({ ...current, level: stepZoom(current.level, steps), fit: false }));

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, height: "100%" }}>
      <Box
        role="toolbar"
        aria-label={t("landing.sample.canvas.label")}
        sx={{ display: "flex", alignItems: "center", flexWrap: "nowrap", gap: 0.75, flex: "none", px: 1.75, py: 1.125, borderBottom: 1, borderColor: "divider" }}
      >
        <IconButton size="small" aria-label={t("landing.sample.canvas.zoomOut")} onClick={() => zoomBy(-1)} disabled={zoom.level <= MIN_ZOOM}>
          <ZoomOutIcon fontSize="small" />
        </IconButton>
        <Button
          size="small"
          color="inherit"
          onClick={() => setZoom((current) => ({ ...current, level: current.fitLevel, fit: true }))}
          aria-label={t("landing.sample.canvas.zoomFit", { percent: Math.round(zoom.level * 100) })}
          sx={(theme) => ({ minWidth: 0, px: 0.75, fontFamily: theme.tokens.font.mono, typography: "caption" })}
        >
          {Math.round(zoom.level * 100)}%
        </Button>
        <IconButton size="small" aria-label={t("landing.sample.canvas.zoomIn")} onClick={() => zoomBy(1)} disabled={zoom.level >= MAX_ZOOM}>
          <ZoomInIcon fontSize="small" />
        </IconButton>
        <Typography variant="caption" sx={(theme) => ({ color: "text.secondary", fontFamily: theme.tokens.font.mono, whiteSpace: "nowrap" })}>
          {t("landing.sample.canvas.pages", { count: pages })}
        </Typography>
        {writing && (
          <Typography
            role="status"
            variant="caption"
            sx={{ color: "text.secondary", px: 0.75, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 0.75 }}
          >
            <CircularProgress size={11} thickness={5} color="inherit" aria-hidden />
            {t("landing.sample.canvas.writing")}
          </Typography>
        )}
      </Box>
      <Box ref={canvasRef} sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", bgcolor: "background.default" }}>
        {template && persona ? (
          <SamplePage
            // A new page for each template, person and replay: it starts over, not ready.
            key={`${personId}:${template.slug}`}
            renderedHtml={html}
            styles={template.styleVariables}
            baseCSS={template.css}
            zoomLevel={zoom.level}
            zoomFit={zoom.fit}
            editable={editable}
            placeholderSrc={finished ? thumbnailUrl(personId, template.slug, locale) : null}
            onPageCount={setPages}
            onFitZoom={(level) => setZoom((current) => ({ ...current, fitLevel: level, ...(current.fit && { level }) }))}
            onElementClick={editLine}
            onEditEnd={endEdit}
          />
        ) : (
          <Box sx={{ position: "relative", flex: 1 }}>
            <PagePlaceholder zoom={null} />
          </Box>
        )}
      </Box>
    </Box>
  );
}

interface SamplePageProps {
  renderedHtml: string;
  styles: TemplateFile["styleVariables"];
  baseCSS: string;
  zoomLevel: number;
  zoomFit: boolean;
  editable: boolean;
  /** The finished CV's picture, under the page until it shows; null is blank paper. */
  placeholderSrc: string | null;
  onPageCount: (pages: number) => void;
  onFitZoom: (zoom: number) => void;
  onElementClick: ElementClickCallback;
  onEditEnd: (elementId: string) => void;
}

/** The app's page frame. Its readiness is its own: a new page (another template) starts not ready, as in the CV view. */
function SamplePage({ renderedHtml, styles, baseCSS, zoomLevel, zoomFit, editable, placeholderSrc, onPageCount, onFitZoom, onElementClick, onEditEnd }: SamplePageProps) {
  const [ready, setReady] = useState(false);
  return (
    <IframeRenderer
      renderedHtml={renderedHtml}
      styles={styles}
      baseCSS={baseCSS}
      additionalCSS=""
      zoomLevel={zoomLevel}
      currentPage={1}
      showPageBreaks
      enableInlineEdit={editable}
      isTemplate={false}
      placeholder={<PagePlaceholder src={placeholderSrc} zoom={zoomFit ? null : zoomLevel} />}
      isIframeReady={ready}
      onIframeReady={() => setReady(true)}
      onIframeReset={() => setReady(false)}
      onIframeLoad={() => {
        // The page's READY can come before its load event, which resets readiness: it is set again.
        setTimeout(() => setReady(true), 100);
      }}
      onPageCountChange={onPageCount}
      onFitZoom={onFitZoom}
      onElementClick={onElementClick}
      onEditSave={onEditEnd}
      onEditCancel={onEditEnd}
    />
  );
}
