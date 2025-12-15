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

import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import type { ComposedTemplate } from "@/types/style.types";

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
  const swrKey = templateId ? `/api/v1/templates/${templateId}/compose` : null;

  const { data, error, isLoading, mutate } = useSWR(swrKey, swrFetcher, {
    // Short deduplication window for real-time template editing
    dedupingInterval: 2000, // 2 seconds
    
    // Auto-refresh every 3 seconds during active editing
    refreshInterval: 3000, // 3 seconds
    
    // Revalidate when window gains focus (ensures fresh data)
    revalidateOnFocus: true,
    
    // Do revalidate when connection is restored (ensures fresh data after offline)
    revalidateOnReconnect: true,
    
    // Keep previous data while revalidating (prevents flicker)
    keepPreviousData: true,
  });

  // Parse the response data
  const composedTemplate = data as ComposedTemplate | undefined;

  return {
    composedTemplate: composedTemplate || null,
    isLoading,
    error,
    mutate,
  };
};

export default useComposedTemplate;
