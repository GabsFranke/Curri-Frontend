/**
 * SWR data hook for fetching composed templates
 *
 * This hook provides a clean interface for fetching composed template data using SWR.
 * It combines layout, sections, and CSS into a final renderable template.
 * 
 * Features:
 * - 1-minute deduplication window to reduce redundant requests
 * - Automatic revalidation on reconnect
 * - Loading and error state management
 * - Manual revalidation support
 */

"use client";

import { useRef } from "react";
import useSWR, { useSWRConfig } from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import type { ComposedTemplate } from "@/types/style.types";

/** SWR key of a template's composed HTML and CSS (`GET /api/v1/templates/:id/compose`). */
export const composedKey = (templateId: string) => `/api/v1/templates/${templateId}/compose`;

/**
 * Return type for useComposedTemplate hook
 */
interface UseComposedTemplateReturn {
  composedTemplate: ComposedTemplate | null;
  isLoading: boolean;
  error: Error | null;
  mutate: () => void;
}

/**
 * Hook for fetching a composed template by ID
 * 
 * The composed template includes:
 * - Final HTML with sections inserted into layout
 * - Combined CSS (global + section-specific)
 * - Style variables
 * - Metadata about empty sections and undefined variables
 *
 * @param templateId - The ID of the template to compose, or null to disable fetching
 * @returns Object containing composed template data, loading state, error state, and mutate function
 * 
 * @example
 * ```tsx
 * const { composedTemplate, isLoading, error, mutate } = useComposedTemplate(templateId);
 * 
 * if (isLoading) return <Spinner />;
 * if (error) return <ErrorMessage error={error} />;
 * if (!composedTemplate) return null;
 * 
 * return <TemplatePreview html={composedTemplate.html} css={composedTemplate.css} />;
 * ```
 */
export const useComposedTemplate = (
  templateId: string | null
): UseComposedTemplateReturn => {
  const swrKey = templateId ? composedKey(templateId) : null;

  const { cache } = useSWRConfig();
  const { data, error, mutate } = useSWR(swrKey, swrFetcher, {
    // Short deduplication window for real-time template editing
    dedupingInterval: 2000, // 2 seconds
    
    // Revalidate when window gains focus (ensures fresh data)
    revalidateOnFocus: true,
    
    // Do revalidate when connection is restored (ensures fresh data after offline)
    revalidateOnReconnect: true,
    
    // Keep previous data while revalidating (prevents flicker)
    keepPreviousData: true,
  });

  // keepPreviousData also keeps the PREVIOUS TEMPLATE's data while a new one loads,
  // and SWR gives no flag for that. Data belongs to this id once the cache holds a
  // value for its key. Curri writing the template empties that value, then
  // revalidates, so the id that last held a value keeps its data meanwhile.
  const ownerRef = useRef<string | null>(null);
  if (swrKey && cache.get(swrKey)?.data !== undefined) ownerRef.current = templateId;
  const composedTemplate =
    data && ownerRef.current === templateId ? (data as ComposedTemplate) : null;

  return {
    composedTemplate,
    // Loading means no data for this id yet. SWR's own flag misses the first render
    // of a new key, and says loading while Curri's write revalidates data that is on screen.
    isLoading: Boolean(swrKey) && !composedTemplate && !error,
    error,
    mutate,
  };
};

export default useComposedTemplate;
