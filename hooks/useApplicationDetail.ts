import { useCallback } from "react";
import useSWR from "swr";
import { useApiClient } from "./useApiClient";
import { swrFetcher, swrArrayFetcher } from "@/lib/swrFetchers";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import type {
  CvApplication,
  CreateCvApplicationDto,
  UpdateCvApplicationDto,
} from "@/lib/api/cv";
import logger from "@/lib/logger";

export const useApplicationDetail = (cvId: string | null) => {
  const apiClient = useApiClient();

  // Fetch CV data with SWR
  const {
    data: cvResponse,
    error: cvError,
    isLoading: cvLoading,
    mutate: mutateCv,
  } = useSWR(cvId ? `/api/v1/cvs/${cvId}` : null, cvId ? swrFetcher : null, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  });

  const cv = cvResponse as CvMetadata | undefined;

  // Fetch applications for this CV
  const {
    data: applicationsData,
    error: applicationsError,
    isLoading: applicationsLoading,
    mutate: mutateApplications,
  } = useSWR(
    cvId ? `/api/v1/cvs/${cvId}/applications` : null,
    cvId ? swrArrayFetcher : null,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
    }
  );

  const applications = (applicationsData as CvApplication[]) || [];

  // Update CV metadata
  const updateCvMetadata = useCallback(
    async (
      updates: Partial<{
        cv_name?: string;
        is_favorite?: boolean;
        template_id?: string;
        tags?: string[];
        version?: string;
        notes?: string;
        job_description?: string;
        job_title?: string;
        company_name?: string;
        job_post_url?: string;
      }>
    ) => {
      if (!cvId) {
        throw new Error("CV ID is required");
      }

      try {
        const result = await apiClient.patchCvMetadata(cvId, updates);
        await mutateCv();
        logger.debug("[useApplicationDetail] CV metadata updated", {
          cvId,
          updates,
        });
        return result;
      } catch (error) {
        logger.error(
          "[useApplicationDetail] Failed to update CV metadata",
          error
        );
        throw error;
      }
    },
    [cvId, apiClient, mutateCv]
  );

  // Create application
  const createApplication = useCallback(
    async (data: CreateCvApplicationDto) => {
      if (!cvId) {
        throw new Error("CV ID is required");
      }

      try {
        const result = await apiClient.createApplication(cvId, data);
        await mutateApplications();
        logger.debug("[useApplicationDetail] Application created", { cvId });
        return result;
      } catch (error) {
        logger.error(
          "[useApplicationDetail] Failed to create application",
          error
        );
        throw error;
      }
    },
    [cvId, apiClient, mutateApplications]
  );

  // Update application
  const updateApplication = useCallback(
    async (applicationId: string, data: UpdateCvApplicationDto) => {
      if (!cvId) {
        throw new Error("CV ID is required");
      }

      try {
        const result = await apiClient.updateApplication(
          cvId,
          applicationId,
          data
        );
        await mutateApplications();
        logger.debug("[useApplicationDetail] Application updated", {
          cvId,
          applicationId,
        });
        return result;
      } catch (error) {
        logger.error(
          "[useApplicationDetail] Failed to update application",
          error
        );
        throw error;
      }
    },
    [cvId, apiClient, mutateApplications]
  );

  // Delete application
  const deleteApplication = useCallback(
    async (applicationId: string) => {
      if (!cvId) {
        throw new Error("CV ID is required");
      }

      try {
        await apiClient.deleteApplication(cvId, applicationId);
        await mutateApplications();
        logger.debug("[useApplicationDetail] Application deleted", {
          cvId,
          applicationId,
        });
      } catch (error) {
        logger.error(
          "[useApplicationDetail] Failed to delete application",
          error
        );
        throw error;
      }
    },
    [cvId, apiClient, mutateApplications]
  );

  return {
    // CV data
    cv,
    cvError,
    cvLoading,
    refreshCv: mutateCv,

    // Applications data
    applications: applications || [],
    applicationsError,
    applicationsLoading,
    refreshApplications: mutateApplications,

    // Actions
    updateCvMetadata,
    createApplication,
    updateApplication,
    deleteApplication,

    // Combined loading state
    isLoading: cvLoading || applicationsLoading,
    error: cvError || applicationsError,
  };
};
