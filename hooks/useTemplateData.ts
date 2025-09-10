/**
 * SWR data hook for fetching individual templates
 * 
 * This hook provides a clean interface for fetching template data using SWR.
 * It follows the same pattern as other data hooks in the application.
 */

"use client";

import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import type { Template } from "@/types/style.types";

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
export const useTemplateData = (templateId: string | null): UseTemplateDataReturn => {
  // SWR key - only fetch if templateId is provided
  const swrKey = templateId ? `/api/v1/templates/${templateId}` : null;
  
  const {
    data,
    error,
    isLoading,
    mutate,
  } = useSWR(swrKey, swrFetcher, {
    refreshInterval: 0, // Don't auto-refresh template data
    revalidateOnFocus: false, // Don't revalidate when window gains focus
    revalidateOnReconnect: true, // Do revalidate when connection is restored
  });

  // Parse the response data
  const template = data as Template | undefined;

  return {
    template: template || null,
    isLoading,
    error: error || null,
    mutate,
  };
};

export default useTemplateData;
