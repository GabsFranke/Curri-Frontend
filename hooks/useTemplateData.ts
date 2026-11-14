/**
 * SWR data hook for fetching individual templates
 *
 * This hook provides a clean interface for fetching template data using SWR.
 * It follows the same pattern as other data hooks in the application.
 */

"use client";

import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { apiLocale } from "@/lib/i18n/apiLocale";
import { rememberTemplateImages } from "@/lib/templateImageMemo";
import type { Template } from "@/types/style.types";

/**
 * SWR key of one template (`GET /api/v1/templates/:id`). With a `locale` other than the default, the
 * read has that language's description and images; it is a key of its own, so only a read that shows
 * a template (not one that edits it, which a `mutate(templateKey(id))` keeps in step) asks for one.
 */
export const templateKey = (templateId: string, locale?: string) => {
  const asked = locale && apiLocale(locale);
  return `/api/v1/templates/${templateId}${asked ? `?locale=${asked}` : ""}`;
};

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
 * @param locale - The language of the description and images, when the template is shown to be looked at
 * @returns Object containing template data, loading state, error state, and mutate function
 */
export const useTemplateData = (
  templateId: string | null,
  locale?: string
): UseTemplateDataReturn => {
  const swrKey = templateId ? templateKey(templateId, locale) : null;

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
