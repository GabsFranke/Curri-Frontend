/**
 * Template Preview Store Selectors
 * 
 * Optimized selectors for template preview store subscriptions.
 * These prevent unnecessary re-renders by selecting only specific state slices.
 */

import type { TemplatePreviewStore } from './templatePreviewStore';

/**
 * Selects only the zoom level
 */
export const selectZoom = (state: TemplatePreviewStore) => state.zoom;

/** Selects whether the page follows the canvas width (the zoom is the fit zoom) */
export const selectZoomFit = (state: TemplatePreviewStore) => state.zoomFit;

/** Selects what the sample CV shows */
export const selectSample = (state: TemplatePreviewStore) => state.sample;
