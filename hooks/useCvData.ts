import useSWR, { mutate } from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCallback, useState } from "react";
import logger from "@/lib/logger";
import { useCvActions } from "./useCvActions";

export interface UseCvDataReturn {
  cvData: CvWithTemplate | null;
  isLoading: boolean;
  error: Error | null;
  updateCvData: (data: Partial<CvWithTemplate>) => Promise<void>;
  mutate: () => Promise<CvWithTemplate | undefined>;
  finalizeCv: () => Promise<void>;
  downloadCv: () => Promise<void>;
  toggleFavorite: () => Promise<void>;
  duplicateCv: () => Promise<void>;
  archiveCv: () => Promise<void>;
  deleteCv: () => Promise<void>;
  isFinalizing: boolean;
  isPerformingAction: boolean;
}

/**
 * SWR-based hook for managing CV data with optimistic updates
 * Fetches CV data using dynamic keys and provides optimistic update capabilities
 *
 * @param cvId - The CV ID to fetch data for, null to skip fetching
 * @returns CV data, loading state, error state, and update functions
 */
export const useCvData = (cvId: string | null): UseCvDataReturn => {
  const { updateCvMetadata, updateCvCustomization, updateCvContent } =
    useApiClient();
  const { showSnackbar } = useSnackbar();
  const {
    finalizeCv: finalizeCvAction,
    downloadCv: downloadCvAction,
    toggleFavorite: toggleFavoriteAction,
    duplicateCv: duplicateCvAction,
    archiveCv: archiveCvAction,
    deleteCv: deleteCvAction,
  } = useCvActions();

  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isPerformingAction, setIsPerformingAction] = useState(false);

  // Create SWR key - null cvId will prevent fetching
  const swrKey = cvId ? `/api/v1/cvs/${cvId}/view` : null;

  const {
    data: cvData,
    error,
    isLoading,
    mutate: swrMutate,
  } = useSWR<CvWithTemplate>(
    swrKey,
    // Use a typed fetcher function to resolve TypeScript issues
    swrKey
      ? async (url: string) => {
          const data = await swrFetcher(url);
          return data as CvWithTemplate;
        }
      : null,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: 5000, // Dedupe requests within 5 seconds
      errorRetryCount: 3,
      errorRetryInterval: 1000,
      onError: (error) => {
        logger.error("[useCvData] SWR error:", error);
        showSnackbar("Failed to load CV data", "error");
      },
      onSuccess: (data) => {
        logger.debug("[useCvData] Successfully loaded CV data:", {
          cvId,
          dataKeys: data ? Object.keys(data) : "no data",
        });
      },
    }
  );

  /**
   * Optimistically update CV data with immediate UI feedback
   * Performs the update via API and then revalidates SWR cache
   */
  const updateCvData = useCallback(
    async (updates: Partial<CvWithTemplate>) => {
      if (!cvId || !cvData) {
        logger.warn(
          "[useCvData] Cannot update CV data: missing cvId or cvData"
        );
        return;
      }

      try {
        logger.debug("[useCvData] Performing optimistic update:", {
          cvId,
          updates,
        });

        // Optimistic update - immediately update the cache
        const optimisticData: CvWithTemplate = {
          ...cvData,
          ...updates,
          // Ensure nested objects are properly merged
          preview_content: updates.preview_content
            ? { ...cvData.preview_content, ...updates.preview_content }
            : cvData.preview_content,
        };

        // Update SWR cache optimistically
        await swrMutate(optimisticData, false);

        // Perform the actual API update
        // CRITICAL: Handle CV customization changes (template, style overrides, section visibility)
        // This ensures that template changes applied via switchTemplate() are persisted to the server.
        // Without this, template changes would be lost after SWR cache revalidation.
        if (
          updates.template_id ||
          updates.style_overrides ||
          updates.section_visibility
        ) {
          await updateCvCustomization(cvId, {
            template_id: updates.template_id,
            style_overrides: updates.style_overrides,
            section_visibility: updates.section_visibility,
          });

          // CRITICAL: Update CV status to DRAFT when customization changes are made
          // This ensures that "Finalize & Generate PDF" button appears instead of "Download PDF"
          // matching the behavior of inline content edits
          await updateCvMetadata(cvId, {
            status: "DRAFT",
          });
        }

        // Handle content changes separately from metadata
        if (updates.preview_content) {
          await updateCvContent(cvId, updates.preview_content);
        }

        // Handle general metadata changes (excluding preview_content)
        if (updates.cv_name || updates.is_favorite !== undefined) {
          await updateCvMetadata(cvId, {
            cv_name: updates.cv_name,
            is_favorite: updates.is_favorite,
          });
        }

        // Revalidate to ensure consistency with server
        await swrMutate();

        logger.debug("[useCvData] Successfully updated CV data:", { cvId });
      } catch (error) {
        logger.error("[useCvData] Failed to update CV data:", error);

        // Revert optimistic update on error
        await swrMutate();

        showSnackbar("Failed to update CV data", "error");
        throw error;
      }
    },
    [
      cvId,
      cvData,
      swrMutate,
      updateCvMetadata,
      updateCvCustomization,
      updateCvContent,
      showSnackbar,
    ]
  );

  /**
   * Manually trigger revalidation of CV data
   */
  const revalidate = useCallback(async () => {
    logger.debug("[useCvData] Manually revalidating CV data:", { cvId });
    return await swrMutate();
  }, [swrMutate, cvId]);

  const finalizeCv = useCallback(async () => {
    if (!cvId) return;

    setIsFinalizing(true);
    try {
      await finalizeCvAction(cvId);
      await revalidate();
    } finally {
      setIsFinalizing(false);
    }
  }, [cvId, finalizeCvAction, revalidate]);

  const downloadCv = useCallback(async () => {
    if (!cvId) return;

    setIsPerformingAction(true);
    try {
      await downloadCvAction(cvId);
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, downloadCvAction]);

  const toggleFavorite = useCallback(async () => {
    if (!cvId || !cvData) return;

    setIsPerformingAction(true);
    try {
      await toggleFavoriteAction(cvId, cvData.is_favorite ?? false);
      await revalidate();
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, cvData, toggleFavoriteAction, revalidate]);

  const duplicateCv = useCallback(async () => {
    if (!cvId) return;

    setIsPerformingAction(true);
    try {
      await duplicateCvAction(cvId);
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, duplicateCvAction]);

  const archiveCv = useCallback(async () => {
    if (!cvId) return;

    setIsPerformingAction(true);
    try {
      await archiveCvAction(cvId);
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, archiveCvAction]);

  const deleteCv = useCallback(async () => {
    if (!cvId) return;

    setIsPerformingAction(true);
    try {
      await deleteCvAction(cvId);
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, deleteCvAction]);

  return {
    cvData: cvData || null,
    isLoading,
    error: error || null,
    updateCvData,
    mutate: revalidate,
    finalizeCv,
    downloadCv,
    toggleFavorite,
    duplicateCv,
    archiveCv,
    deleteCv,
    isFinalizing,
    isPerformingAction,
  };
};

/**
 * Utility function to invalidate CV data cache for a specific CV
 * Useful for triggering revalidation from other components
 */
export const invalidateCvData = (cvId: string) => {
  const key = `/api/v1/cvs/${cvId}/view`;
  logger.debug("[useCvData] Invalidating CV data cache:", { cvId, key });
  return mutate(key);
};

/**
 * Utility function to invalidate all CV data caches
 * Useful for global cache invalidation
 */
export const invalidateAllCvData = () => {
  logger.debug("[useCvData] Invalidating all CV data caches");
  return mutate(
    (key) =>
      typeof key === "string" &&
      key.startsWith("/api/v1/cvs/") &&
      key.endsWith("/view"),
    undefined,
    { revalidate: true }
  );
};
