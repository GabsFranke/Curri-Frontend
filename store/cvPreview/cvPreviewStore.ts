/**
 * CV Preview Store Implementation
 *
 * Uses Zustand vanilla store for scoped instances per CVPreview component.
 * Each preview gets its own isolated store to prevent state collisions.
 */

import { createStore } from "zustand/vanilla";
import { devtools } from "zustand/middleware";
import { subscribeWithSelector } from "zustand/middleware";
import type {
  CVPreviewDomainActions,
  CVPreviewStore,
  CVPreviewState,
  CVPreviewStoreConfig,
  ZoomLevel,
} from "./types";
import { DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM, stepZoom } from "./types";

/**
 * Default initial state for the store
 */
const createInitialState = (
  config?: Partial<CVPreviewStoreConfig>
): CVPreviewState => ({
  // Zoom and viewport
  zoom: config?.initialZoom ?? DEFAULT_ZOOM,
  zoomFit: config?.initialZoom === undefined,
  fitZoom: DEFAULT_ZOOM,
  minZoom: MIN_ZOOM,
  maxZoom: MAX_ZOOM,

  // Page navigation
  currentPage: config?.initialPage ?? 1,
  totalPages: 1,

  // UI toggles
  showToolbar: config?.initialShowToolbar ?? true,
  showPageBreaks: config?.initialShowPageBreaks ?? true,
  enableInlineEdit: config?.initialEnableInlineEdit ?? false,

  // Action states
  isFinalizing: false,
  isPerformingAction: false,
  isSaving: false,

  // Error handling
  error: null,
});

/**
 * Creates a CV Preview store instance
 * Each CVPreview component gets its own isolated store instance
 *
 * The actions are read at each call through `getDomainActions`, so a store made once can run the
 * actions of the latest render (the provider passes them in). Without it, the config's actions are used.
 */
export function createCVPreviewStore(
  config: CVPreviewStoreConfig,
  getDomainActions: () => CVPreviewDomainActions = () => config.domainActions
) {
  const { storeId = "cv-preview" } = config;

  const store = createStore<CVPreviewStore>()(
    devtools(
      subscribeWithSelector((set, get) => ({
        // Initial state
        ...createInitialState(config),

        // ==================== ZOOM CONTROLS ====================
        setZoom: (zoom: ZoomLevel) => {
          set({ zoom: stepZoom(zoom, 0), zoomFit: false }, false, "setZoom");
        },

        zoomIn: () => {
          set({ zoom: stepZoom(get().zoom, 1), zoomFit: false }, false, "zoomIn");
        },

        zoomOut: () => {
          set({ zoom: stepZoom(get().zoom, -1), zoomFit: false }, false, "zoomOut");
        },

        resetZoom: () => {
          set({ zoom: get().fitZoom, zoomFit: true }, false, "resetZoom");
        },

        setFitZoom: (fitZoom: ZoomLevel) => {
          set(get().zoomFit ? { fitZoom, zoom: fitZoom } : { fitZoom }, false, "setFitZoom");
        },

        // ==================== PAGE CONTROLS ====================
        setCurrentPage: (currentPage: number) => {
          const { totalPages } = get();
          const clampedPage = Math.max(1, Math.min(currentPage, totalPages));
          set({ currentPage: clampedPage }, false, "setCurrentPage");
        },

        setTotalPages: (totalPages: number) => {
          const { currentPage } = get();
          const clampedPages = Math.max(1, totalPages);
          const clampedCurrentPage = Math.max(
            1,
            Math.min(currentPage, clampedPages)
          );
          set(
            {
              totalPages: clampedPages,
              currentPage: clampedCurrentPage,
            },
            false,
            "setTotalPages"
          );
        },

        nextPage: () => {
          const { currentPage, totalPages } = get();
          if (currentPage < totalPages) {
            set({ currentPage: currentPage + 1 }, false, "nextPage");
          }
        },

        prevPage: () => {
          const { currentPage } = get();
          if (currentPage > 1) {
            set({ currentPage: currentPage - 1 }, false, "prevPage");
          }
        },

        // ==================== UI TOGGLES ====================
        setShowToolbar: (showToolbar: boolean) => {
          set({ showToolbar }, false, "setShowToolbar");
        },

        setShowPageBreaks: (showPageBreaks: boolean) => {
          set({ showPageBreaks }, false, "setShowPageBreaks");
        },

        setEnableInlineEdit: (enableInlineEdit: boolean) => {
          set({ enableInlineEdit }, false, "setEnableInlineEdit");
        },

        togglePageBreaks: () => {
          const { showPageBreaks } = get();
          set({ showPageBreaks: !showPageBreaks }, false, "togglePageBreaks");
        },

        toggleInlineEdit: () => {
          const { enableInlineEdit } = get();
          set(
            { enableInlineEdit: !enableInlineEdit },
            false,
            "toggleInlineEdit"
          );
        },

        // ==================== ACTION STATE MANAGEMENT ====================
        setFinalizing: (isFinalizing: boolean) => {
          set({ isFinalizing }, false, "setFinalizing");
        },

        setPerformingAction: (isPerformingAction: boolean) => {
          set({ isPerformingAction }, false, "setPerformingAction");
        },

        setSaving: (isSaving: boolean) => {
          set({ isSaving }, false, "setSaving");
        },

        // ==================== ERROR HANDLING ====================
        setError: (error: string | null) => {
          set({ error }, false, "setError");
        },

        clearError: () => {
          set({ error: null }, false, "clearError");
        },

        // ==================== DOMAIN ACTION WRAPPERS ====================
        // These wrap the injected domain actions with loading state management

        finalize: async () => {
          try {
            set({ isFinalizing: true, error: null }, false, "finalize:start");
            await getDomainActions().onFinalize();
          } catch (error) {
            const message =
              error instanceof Error ? error.message : "Failed to finalize CV";
            set({ error: message }, false, "finalize:error");
            throw error;
          } finally {
            set({ isFinalizing: false }, false, "finalize:end");
          }
        },

        download: async () => {
          try {
            set(
              { isPerformingAction: true, error: null },
              false,
              "download:start"
            );
            await getDomainActions().onDownload();
          } catch (error) {
            const message =
              error instanceof Error ? error.message : "Failed to download CV";
            set({ error: message }, false, "download:error");
            throw error;
          } finally {
            set({ isPerformingAction: false }, false, "download:end");
          }
        },

        toggleFavorite: async () => {
          try {
            set(
              { isPerformingAction: true, error: null },
              false,
              "toggleFavorite:start"
            );
            await getDomainActions().onToggleFavorite();
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : "Failed to toggle favorite";
            set({ error: message }, false, "toggleFavorite:error");
            throw error;
          } finally {
            set({ isPerformingAction: false }, false, "toggleFavorite:end");
          }
        },

        duplicate: async () => {
          try {
            set(
              { isPerformingAction: true, error: null },
              false,
              "duplicate:start"
            );
            await getDomainActions().onDuplicate();
          } catch (error) {
            const message =
              error instanceof Error ? error.message : "Failed to duplicate CV";
            set({ error: message }, false, "duplicate:error");
            throw error;
          } finally {
            set({ isPerformingAction: false }, false, "duplicate:end");
          }
        },

        archive: async () => {
          try {
            set(
              { isPerformingAction: true, error: null },
              false,
              "archive:start"
            );
            await getDomainActions().onArchive();
          } catch (error) {
            const message =
              error instanceof Error ? error.message : "Failed to archive CV";
            set({ error: message }, false, "archive:error");
            throw error;
          } finally {
            set({ isPerformingAction: false }, false, "archive:end");
          }
        },

        delete: async () => {
          try {
            set(
              { isPerformingAction: true, error: null },
              false,
              "delete:start"
            );
            await getDomainActions().onDelete();
          } catch (error) {
            const message =
              error instanceof Error ? error.message : "Failed to delete CV";
            set({ error: message }, false, "delete:error");
            throw error;
          } finally {
            set({ isPerformingAction: false }, false, "delete:end");
          }
        },

        save: async () => {
          try {
            set({ isSaving: true, error: null }, false, "save:start");
            await getDomainActions().onSave();
          } catch (error) {
            const message =
              error instanceof Error ? error.message : "Failed to save CV";
            set({ error: message }, false, "save:error");
            throw error;
          } finally {
            set({ isSaving: false }, false, "save:end");
          }
        },
      })),
      {
        name: `${storeId}-store`,
        enabled: process.env.NODE_ENV === "development",
      }
    )
  );

  return store;
}

/**
 * Type for the store instance
 */
export type CVPreviewStoreInstance = ReturnType<typeof createCVPreviewStore>;
