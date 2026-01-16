/**
 * Template Preview Provider
 *
 * React Context provider that creates and provides a scoped Zustand store
 * for Template Preview components. Each preview gets its own isolated store instance.
 * This is a simplified version of the CV Preview Provider.
 */

"use client";

import React, {
  createContext,
  useContext,
  useRef,
  type ReactNode,
} from "react";
import { useStore } from "zustand";
import {
  createTemplatePreviewStore,
  type TemplatePreviewStoreInstance,
  type TemplatePreviewStore,
  type TemplatePreviewStoreConfig,
} from "./templatePreviewStore";

// ==================== CONTEXT ====================

const TemplatePreviewStoreContext =
  createContext<TemplatePreviewStoreInstance | null>(null);

// ==================== PROVIDER ====================

export interface TemplatePreviewProviderProps {
  children: ReactNode;
  config?: Partial<TemplatePreviewStoreConfig>;
}

/**
 * Provider component that creates and provides a Template Preview store
 *
 * @example
 * ```tsx
 * <TemplatePreviewProvider config={{ storeId: 'template-123' }}>
 *   <TemplatePreview template={template} />
 * </TemplatePreviewProvider>
 * ```
 */
export const TemplatePreviewProvider: React.FC<
  TemplatePreviewProviderProps
> = ({ children, config = {} }) => {
  // Create store instance per unique storeId to prevent stale state
  const storeRef = useRef<{
    store: TemplatePreviewStoreInstance;
    storeId: string;
  } | undefined>(undefined);

  const currentStoreId = config.storeId || "template-preview";

  // Re-create store if storeId changes to prevent cross-template state contamination
  if (!storeRef.current || storeRef.current.storeId !== currentStoreId) {
    storeRef.current = {
      store: createTemplatePreviewStore({
        storeId: currentStoreId,
        ...config,
      }),
      storeId: currentStoreId,
    };
  }

  return (
    <TemplatePreviewStoreContext.Provider value={storeRef.current.store}>
      {children}
    </TemplatePreviewStoreContext.Provider>
  );
};

// ==================== HOOKS ====================

/**
 * Hook to access the Template Preview store with a selector
 *
 * @param selector - Function to select specific state from the store
 * @returns Selected state from the store
 *
 * @example
 * ```tsx
 * // Subscribe to zoom state only
 * const zoom = useTemplatePreviewStore(state => state.zoom);
 *
 * // Subscribe to zoom controls
 * const { zoomIn, zoomOut, resetZoom } = useTemplatePreviewStore(
 *   state => ({
 *     zoomIn: state.zoomIn,
 *     zoomOut: state.zoomOut,
 *     resetZoom: state.resetZoom
 *   })
 * );
 * ```
 */
export function useTemplatePreviewStore<T>(
  selector: (state: TemplatePreviewStore) => T
): T {
  const store = useContext(TemplatePreviewStoreContext);

  if (!store) {
    throw new Error(
      "useTemplatePreviewStore must be used within a TemplatePreviewProvider. " +
        "Wrap your component tree with <TemplatePreviewProvider> to use this hook."
    );
  }

  return useStore(store, selector);
}

/**
 * Hook to get the raw store instance
 * Use this sparingly - prefer useTemplatePreviewStore with selectors
 */
export function useTemplatePreviewStoreInstance(): TemplatePreviewStoreInstance {
  const store = useContext(TemplatePreviewStoreContext);

  if (!store) {
    throw new Error(
      "useTemplatePreviewStoreInstance must be used within a TemplatePreviewProvider"
    );
  }

  return store;
}
