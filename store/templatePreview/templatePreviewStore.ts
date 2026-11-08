/**
 * Template Preview Store Implementation (Simplified)
 *
 * Creates a scoped store for template preview UI state. This is a simplified
 * version of the CV preview store focused on zoom and basic UI controls.
 */

import { createStore } from "zustand/vanilla";
import { devtools } from "zustand/middleware";
import { subscribeWithSelector } from "zustand/middleware";

// Reuse zoom types and constants from cvPreview/types for consistency
import type { ZoomLevel } from "@/store/cvPreview/types";
import { DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM, stepZoom } from "@/store/cvPreview/types";

// ==================== TYPES ====================

/** What the preview's sample CV shows. Left unset, the server's default: the template's own persona, the sections a new CV starts with. */
export interface SampleSettings {
  /** A persona id, or null for the template's own. */
  persona: string | null;
  /** The sections the user showed or hid. */
  section_visibility: Record<string, boolean>;
  /** The section order the user set; empty for the template's. */
  section_order: string[];
}

export const DEFAULT_SAMPLE: SampleSettings = { persona: null, section_visibility: {}, section_order: [] };

export interface TemplatePreviewState {
  // Zoom and viewport, as in the CV preview store: the page fits the canvas width until zoomed
  zoom: ZoomLevel;
  zoomFit: boolean;
  fitZoom: ZoomLevel;
  readonly minZoom: ZoomLevel;
  readonly maxZoom: ZoomLevel;

  // UI toggles
  showToolbar: boolean;

  // The sample CV the page shows: only the preview, never the template
  sample: SampleSettings;
}

export interface TemplatePreviewActions {
  // Zoom controls
  setZoom: (zoom: ZoomLevel) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  setFitZoom: (zoom: ZoomLevel) => void;

  // UI toggles
  setShowToolbar: (show: boolean) => void;

  /** Changes what the sample shows; the fields left out stay. */
  setSample: (changes: Partial<SampleSettings>) => void;
}

export interface TemplatePreviewStore extends TemplatePreviewState, TemplatePreviewActions {}

export interface TemplatePreviewStoreConfig {
  initialZoom?: ZoomLevel;
  initialShowToolbar?: boolean;
  storeId?: string;
}

// ==================== INITIAL STATE ====================

const createInitialState = (config?: Partial<TemplatePreviewStoreConfig>): TemplatePreviewState => ({
  zoom: config?.initialZoom ?? DEFAULT_ZOOM,
  zoomFit: config?.initialZoom === undefined,
  fitZoom: DEFAULT_ZOOM,
  minZoom: MIN_ZOOM,
  maxZoom: MAX_ZOOM,
  showToolbar: config?.initialShowToolbar ?? true,
  sample: DEFAULT_SAMPLE,
});

// ==================== STORE FACTORY ====================

export function createTemplatePreviewStore(config: TemplatePreviewStoreConfig) {
  const { storeId = "template-preview" } = config;

  const store = createStore<TemplatePreviewStore>()(
    devtools(
      subscribeWithSelector((set, get) => ({
        // Initial state
        ...createInitialState(config),

        // Zoom controls
        setZoom: (zoom: ZoomLevel) => set({ zoom: stepZoom(zoom, 0), zoomFit: false }, false, "setZoom"),
        zoomIn: () => set({ zoom: stepZoom(get().zoom, 1), zoomFit: false }, false, "zoomIn"),
        zoomOut: () => set({ zoom: stepZoom(get().zoom, -1), zoomFit: false }, false, "zoomOut"),
        resetZoom: () => set({ zoom: get().fitZoom, zoomFit: true }, false, "resetZoom"),
        setFitZoom: (fitZoom: ZoomLevel) =>
          set(get().zoomFit ? { fitZoom, zoom: fitZoom } : { fitZoom }, false, "setFitZoom"),

        // UI toggles
        setShowToolbar: (show: boolean) => set({ showToolbar: show }, false, "setShowToolbar"),

        setSample: (changes: Partial<SampleSettings>) =>
          set({ sample: { ...get().sample, ...changes } }, false, "setSample"),
      })),
      {
        name: `${storeId}-store`,
        enabled: process.env.NODE_ENV === "development",
      }
    )
  );

  return store;
}

export type TemplatePreviewStoreInstance = ReturnType<typeof createTemplatePreviewStore>;

