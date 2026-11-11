/**
 * CV Preview Store Provider
 *
 * React Context provider that creates and provides a scoped Zustand store
 * for CV Preview components. Each CVPreview gets its own isolated store instance.
 */

import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { useStore } from "zustand";
import {
  createCVPreviewStore,
  type CVPreviewStoreInstance,
} from "./cvPreviewStore";
import type { CVPreviewStore, CVPreviewStoreConfig } from "./types";

/**
 * Context for the CV Preview store instance
 */
const CVPreviewStoreContext = createContext<CVPreviewStoreInstance | null>(
  null
);

/**
 * Props for the CVPreviewProvider component
 */
export interface CVPreviewProviderProps {
  children: ReactNode;
  config: CVPreviewStoreConfig;
}

/**
 * Provider component that creates and provides a CV Preview store
 *
 * @example
 * ```tsx
 * const domainActions = {
 *   onFinalize: async () => { ... },
 *   onDownload: async () => { ... },
 *   // ... other actions
 * };
 *
 * <CVPreviewProvider config={{ domainActions, storeId: 'cv-123' }}>
 *   <PreviewComponents />
 * </CVPreviewProvider>
 * ```
 */
export const CVPreviewProvider: React.FC<CVPreviewProviderProps> = ({
  children,
  config,
}) => {
  // The store is made once per mount, but its actions are the latest render's: they close over the
  // page's state, the signed-in user among it. The first render of a page load comes before the user
  // has loaded, so its actions would refuse every call.
  const latestActions = useRef(config.domainActions);
  useLayoutEffect(() => {
    latestActions.current = config.domainActions;
  });

  const storeRef = useRef<CVPreviewStoreInstance | undefined>(undefined);

  if (!storeRef.current) {
    storeRef.current = createCVPreviewStore(config, () => latestActions.current);
  }

  return (
    <CVPreviewStoreContext.Provider value={storeRef.current}>
      {children}
    </CVPreviewStoreContext.Provider>
  );
};

/**
 * Hook to access the CV Preview store with a selector
 *
 * @param selector - Function to select specific state from the store
 * @param equality - Optional equality function for optimization (defaults to Object.is)
 * @returns Selected state from the store
 *
 * @example
 * ```tsx
 * // Subscribe to zoom state only
 * const zoom = useCVPreviewStore(state => state.zoom);
 *
 * // Subscribe to multiple values with custom equality
 * const zoomControls = useCVPreviewStore(
 *   state => ({
 *     zoom: state.zoom,
 *     canZoomIn: state.zoom < state.maxZoom,
 *     canZoomOut: state.zoom > state.minZoom
 *   }),
 *   shallow
 * );
 *
 * // Subscribe to actions
 * const { zoomIn, zoomOut } = useCVPreviewStore(
 *   state => ({
 *     zoomIn: state.zoomIn,
 *     zoomOut: state.zoomOut
 *   })
 * );
 * ```
 */
export function useCVPreviewStore<T>(
  selector: (state: CVPreviewStore) => T,
  _equalityFn?: (a: T, b: T) => boolean
): T {
  const store = useContext(CVPreviewStoreContext);
  if (!store) {
    throw new Error(
      "useCVPreviewStore must be used within a CVPreviewProvider. " +
        "Wrap your component tree with <CVPreviewProvider> to use this hook."
    );
  }
  return useStore(store, selector);
}

/**
 * Hook to get the raw store instance
 * Use this sparingly - prefer useCVPreviewStore with selectors
 *
 * @returns The raw store instance
 */
export function useCVPreviewStoreInstance(): CVPreviewStoreInstance {
  const store = useContext(CVPreviewStoreContext);

  if (!store) {
    throw new Error(
      "useCVPreviewStoreInstance must be used within a CVPreviewProvider"
    );
  }

  return store;
}
