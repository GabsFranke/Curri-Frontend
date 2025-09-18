/**
 * SWR data hook for fetching individual templates
 *
 * This hook provides a clean interface for fetching template data using SWR.
 * It follows the same pattern as other data hooks in the application.
 * Enhanced to handle 404 errors gracefully when templates are deleted.
 */

"use client";

import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { useTemplateViewStore } from "@/store/templateViewStore";
import type { Template } from "@/types/style.types";

/**
 * Return type for useTemplateData hook
 */
interface UseTemplateDataReturn {
  template: Template | null;
  isLoading: boolean;
  error: Error | null;
  mutate: () => void;
  isDeleted: boolean; // New flag to indicate if template was deleted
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
  // Get the active template ID from the store to check for mismatches
  const activeTemplateId = useTemplateViewStore(
    (state) => state.activeTemplateId
  );

  // SWR key - only fetch if templateId is provided and matches the active template
  const shouldFetch = templateId && templateId === activeTemplateId;
  const swrKey = shouldFetch ? `/api/v1/templates/${templateId}` : null;

  const { data, error, isLoading, mutate } = useSWR(swrKey, swrFetcher, {
    refreshInterval: 0, // Don't auto-refresh template data
    revalidateOnFocus: false, // Don't revalidate when window gains focus
    revalidateOnReconnect: true, // Do revalidate when connection is restored
    errorRetryCount: 0, // Don't retry on 404 errors
  });

  // Parse the response data
  const template = data as Template | undefined;

  // Check if the template was deleted (404 error with specific message)
  const isDeleted =
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.includes("Template with ID") &&
    error.message.includes("not found");

  // Return null template if it was deleted or if templateId doesn't match active template
  const finalTemplate = isDeleted || !shouldFetch ? null : template || null;

  // Only return an error if it's not a 404 (template not found)
  const finalError = isDeleted ? null : error || null;

  return {
    template: finalTemplate,
    isLoading,
    error: finalError,
    mutate,
    isDeleted,
  };
};

export default useTemplateData;
