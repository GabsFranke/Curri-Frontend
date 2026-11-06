/**
 * SWR data hook for fetching individual templates
 *
 * This hook provides a clean interface for fetching template data using SWR.
 * It follows the same pattern as other data hooks in the application.
 */

"use client";

import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { rememberTemplateImages } from "@/lib/templateImageMemo";
import type { Template } from "@/types/style.types";

/** SWR key of one template (`GET /api/v1/templates/:id`). */
export const templateKey = (templateId: string) => `/api/v1/templates/${templateId}`;

/**
 * Return type for useTemplateData hook
 */
interface UseTemplateDataReturn {
  template: Template | null;
  isLoading: boolean;
  error: Error | null;
  mutate: () => void;
}

/**
 * Hook for fetching a single template by ID
 *
 * @param templateId - The ID of the template to fetch, or null to disable fetching
 * @returns Object containing template data, loading state, error state, and mutate function
 */
export const useTemplateData = (
  templateId: string | null
): UseTemplateDataReturn => {
  const swrKey = templateId ? templateKey(templateId) : null;

  const { data, error, isLoading, mutate } = useSWR(swrKey, swrFetcher, {
    refreshInterval: 0, // Don't auto-refresh template data
    revalidateOnFocus: false, // Don't revalidate when window gains focus
    revalidateOnReconnect: true, // Do revalidate when connection is restored
  });

  // Parse the response data
  const template = data as Template | undefined;
  if (template) rememberTemplateImages([template]);

  return {
    template: template || null,
    isLoading,
    error,
    mutate,
  };
};

export default useTemplateData;
