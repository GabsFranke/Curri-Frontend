import useSWR, { mutate } from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCallback, useState } from "react";
import logger from "@/lib/logger";
import { useRouter } from "next/navigation";
import { useCvViewStore } from "@/store/cvViewStore";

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
  const {
    updateCvMetadata,
    finalizeCvPdf,
    getCvDownloadUrl,
    deleteCv: deleteCvApi,
    archiveCv: archiveCvApi,
    duplicateCv: duplicateCvApi,
  } = useApiClient();
  const { showSnackbar } = useSnackbar();
  const router = useRouter();
  const { closeCvTab } = useCvViewStore();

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
        if (
          updates.preview_content ||
          updates.cv_name ||
          updates.is_favorite !== undefined
        ) {
          await updateCvMetadata(cvId, {
            cv_name: updates.cv_name,
            is_favorite: updates.is_favorite,
            preview_content: updates.preview_content,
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
    [cvId, cvData, swrMutate, updateCvMetadata, showSnackbar]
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
      await finalizeCvPdf(cvId);
      showSnackbar("CV finalized successfully and PDF generated!", "success");
      await revalidate();
    } catch (error) {
      logger.error("Failed to finalize CV:", error);
      showSnackbar("Failed to finalize CV", "error");
    } finally {
      setIsFinalizing(false);
    }
  }, [cvId, finalizeCvPdf, showSnackbar, revalidate]);

  const downloadCv = useCallback(async () => {
    if (!cvId) return;

    setIsPerformingAction(true);
    try {
      const result = await getCvDownloadUrl(cvId);
      window.open(result.data.downloadUrl, "_blank");
      showSnackbar("CV download started", "success");
    } catch (error) {
      logger.error("Failed to download CV:", error);
      showSnackbar("Failed to download CV", "error");
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, getCvDownloadUrl, showSnackbar]);

  const toggleFavorite = useCallback(async () => {
    if (!cvId || !cvData) return;

    setIsPerformingAction(true);
    try {
      await updateCvMetadata(cvId, {
        is_favorite: !cvData.is_favorite,
      });
      showSnackbar(
        cvData.is_favorite ? "Removed from favorites" : "Added to favorites",
        "success"
      );
      await revalidate();
    } catch (error) {
      logger.error("Failed to toggle favorite:", error);
      showSnackbar("Failed to update favorite status", "error");
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, cvData, updateCvMetadata, showSnackbar, revalidate]);

  const duplicateCv = useCallback(async () => {
    if (!cvId) return;

    setIsPerformingAction(true);
    try {
      await duplicateCvApi(cvId);
      showSnackbar("CV duplicated successfully", "success");
    } catch (error) {
      logger.error("Failed to duplicate CV:", error);
      showSnackbar("Failed to duplicate CV", "error");
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, duplicateCvApi, showSnackbar]);

  const archiveCv = useCallback(async () => {
    if (!cvId) return;

    setIsPerformingAction(true);
    try {
      await archiveCvApi(cvId);
      showSnackbar("CV archived successfully", "success");
      router.push("/dashboard/my-cvs");
    } catch (error) {
      logger.error("Failed to archive CV:", error);
      showSnackbar("Failed to archive CV", "error");
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, archiveCvApi, showSnackbar, router]);

  const deleteCv = useCallback(async () => {
    if (!cvId) return;

    setIsPerformingAction(true);
    try {
      await deleteCvApi(cvId);
      showSnackbar("CV deleted successfully", "success");
      closeCvTab(cvId);
      mutate("/api/v1/cvs?page=1&limit=100");
      router.push("/dashboard/my-cvs");
    } catch (error) {
      logger.error("Failed to delete CV:", error);
      showSnackbar("Failed to delete CV", "error");
    } finally {
      setIsPerformingAction(false);
    }
  }, [cvId, deleteCvApi, showSnackbar, router, closeCvTab]);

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
