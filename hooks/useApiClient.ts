import { useUser } from "@auth0/nextjs-auth0";
import { useCallback, useMemo } from "react";
import * as apiClient from "@/lib/api";
import { updateCvContent as updateCvContentApi } from "@/lib/api";
import logger from "@/lib/logger";
import type {
  Transaction,
  BillingConfigDto,
  TransactionCategory,
} from "@/types/billing.types";

export const useApiClient = () => {
  const { user, error: authError, isLoading: isAuthLoading } = useUser();
  // isAuthenticated will be derived dynamically within callApiWrapper
  // to ensure the latest user state from the hook is used.

  // Helper function to wrap API calls with auth checks
  const callApiWrapper = useCallback(
    async <A extends unknown[], R>(
      apiFunc: (...args: A) => Promise<R>,
      ...args: A
    ): Promise<R> => {
      // Don't make API calls while auth is still loading
      if (isAuthLoading) {
        logger.debug("useApiClient: Auth is still loading, deferring API call");
        throw new Error("AuthLoading");
      }

      // Check if user is authenticated
      if (!user) {
        logger.error("useApiClient: User is not authenticated. API call aborted.");
        throw new Error("UserNotAuthenticated");
      }

      try {
        // Token is now handled by the interceptor in apiClient.ts
        // No need to fetch or pass the token here.
        return await apiFunc(...args);
      } catch (error: unknown) {
        // The response interceptor in apiClient.ts will have already logged details.
        // This catch block in the hook can be used for UI-specific error handling
        // or to transform the error further if needed by components.
        // For now, we'll log that it was caught here and re-throw.
        logger.error(
          `useApiClient: Error caught after calling apiFunc '${
            (apiFunc as { name?: string }).name || "unknownFunction"
          }':`,
          error
        );

        // Example: if you want to attach additional context from the hook
        // if (error instanceof Error) {
        //   error.message = `API Call via useApiClient failed: ${error.message}`;
        // }
        throw error; // Re-throw the error for the component to handle
      }
    },
    [isAuthLoading, user]
  );

  // Wrapped API functions
  // Note: The 'any' types for data/params should ideally be replaced with
  // specific DTO types if available for better type safety.
  // Specific DTO types are now imported in apiClient.ts and should be used here.
  // For example, CreateExperienceItemDto, UpdateExperienceItemDto from '@/store/profileSlices/types'
  return useMemo(
    () => ({
      // CVs
      fetchCvs: (params?: Record<string, unknown>) =>
        callApiWrapper(apiClient.fetchCvs, params),
      fetchCvById: (cvId: string) =>
        callApiWrapper(apiClient.fetchCvById, cvId),
      fetchCvWithTemplate: (cvId: string) =>
        callApiWrapper(apiClient.fetchCvWithTemplate, cvId),
      fetchResolvedCvContent: (cvId: string) =>
        callApiWrapper(apiClient.fetchResolvedCvContent, cvId),
      fetchCvStructureData: (cvId: string) =>
        callApiWrapper(apiClient.fetchCvStructureData, cvId),
      finalizeCvPdf: (cvId: string) =>
        callApiWrapper(apiClient.finalizeCvPdf, cvId),
      getCvDownloadUrl: (cvId: string) =>
        callApiWrapper(apiClient.getCvDownloadUrl, cvId),
      updateCvMetadata: (cvId: string, data: Record<string, unknown>) =>
        callApiWrapper(apiClient.updateCvMetadata, cvId, data),
      patchCvMetadata: (
        cvId: string,
        data: Partial<{
          cv_name?: string;
          is_favorite?: boolean;
          template_id?: string;
          tags?: string[];
          version?: string;
          notes?: string;
        }>
      ) => callApiWrapper(apiClient.patchCvMetadata, cvId, data),
      deleteCv: (cvId: string) => callApiWrapper(apiClient.deleteCv, cvId),
      archiveCv: (cvId: string) => callApiWrapper(apiClient.archiveCv, cvId),
      duplicateCv: (cvId: string) =>
        callApiWrapper(apiClient.duplicateCv, cvId),
      updateCvCustomization: (
        cvId: string,
        customization: {
          style_overrides?: Record<string, unknown>;
          section_visibility?: Record<string, boolean>;
          template_id?: string;
        }
      ) => callApiWrapper(apiClient.updateCvCustomization, cvId, customization),
      updateCvContent: (cvId: string, content: Record<string, unknown>) =>
        callApiWrapper(updateCvContentApi, cvId, content),
      updateCvOverrides: (
        cvId: string,
        data: {
          canonical_id: string;
          section_type: string;
          override_data: Record<string, unknown>;
          created_by: 'agent' | 'user';
        }
      ) => callApiWrapper(apiClient.updateCvOverrides, cvId, data),
      updateCvStructure: (
        cvId: string,
        data: {
          section_visibility?: Record<string, boolean>;
          item_visibility?: Record<string, boolean>;
          field_visibility?: Record<string, Record<string, boolean>>;
          section_order?: string[];
          item_order?: Record<string, Record<string, number>>;
        }
      ) => callApiWrapper(apiClient.updateCvStructure, cvId, data),
      deleteAllCvOverrides: (cvId: string) =>
        callApiWrapper(apiClient.deleteAllCvOverrides, cvId),
      deleteCvItemOverride: (cvId: string, canonicalId: string) =>
        callApiWrapper(apiClient.deleteCvItemOverride, cvId, canonicalId),
      deleteCvSectionOverrides: (cvId: string, sectionType: string) =>
        callApiWrapper(apiClient.deleteCvSectionOverrides, cvId, sectionType),
      updateCvStatus: (cvId: string, status: string) =>
        callApiWrapper(apiClient.updateCvStatus, cvId, status),

      // CV Applications
      createApplication: (
        cvId: string,
        data: apiClient.CreateCvApplicationDto
      ): Promise<apiClient.CvApplication> =>
        callApiWrapper(apiClient.createApplication, cvId, data),
      listApplications: (cvId: string): Promise<apiClient.CvApplication[]> =>
        callApiWrapper(apiClient.listApplications, cvId),
      updateApplication: (
        cvId: string,
        applicationId: string,
        data: apiClient.UpdateCvApplicationDto
      ): Promise<apiClient.CvApplication> =>
        callApiWrapper(apiClient.updateApplication, cvId, applicationId, data),
      deleteApplication: (cvId: string, applicationId: string): Promise<void> =>
        callApiWrapper(apiClient.deleteApplication, cvId, applicationId),

      // Templates
      fetchTemplates: () => callApiWrapper(apiClient.fetchTemplates),
      fetchTemplateById: (templateId: string) =>
        callApiWrapper(apiClient.fetchTemplateById, templateId),
      updateTemplate: (templateId: string, data: Record<string, unknown>) =>
        callApiWrapper(apiClient.updateTemplate, templateId, data),
      deleteTemplate: (templateId: string) =>
        callApiWrapper(apiClient.deleteTemplate, templateId),
      duplicateTemplate: (templateId: string, data?: { name?: string }) =>
        callApiWrapper(apiClient.duplicateTemplate, templateId, data),

      // Subscriptions
      createCheckoutSession: (planId: string) =>
        callApiWrapper(apiClient.createCheckoutSession, planId),
      getSubscriptionStatus: () =>
        callApiWrapper(apiClient.getSubscriptionStatus),
      getSubscriptionTiers: () => callApiWrapper(apiClient.getSubscriptionTiers),

      // Billing
      getBalance: (): Promise<{ balanceCents: number }> =>
        callApiWrapper(apiClient.getBalance),
      getTransactions: (
        limit?: number,
        offset?: number,
        category?: TransactionCategory | "ALL"
      ): Promise<Transaction[]> =>
        callApiWrapper(apiClient.getTransactions, limit, offset, category),
      getBillingConfig: (): Promise<BillingConfigDto> =>
        callApiWrapper(apiClient.getBillingConfig),

      // Streaming
      createTask: (payload: apiClient.InvokeAgentPayload, file?: File) =>
        callApiWrapper(apiClient.createTask, payload, file),
      cancelTask: (taskId: string) =>
        callApiWrapper(apiClient.cancelTask, taskId),

      // Task reconnection
      getActiveTaskForSession: (sessionId: string) =>
        callApiWrapper(apiClient.getActiveTaskForSession, sessionId),
      getTaskStatus: (taskId: string) =>
        callApiWrapper(apiClient.getTaskStatus, taskId),

      // Summarization
      summarizeSession: (sessionId: string, activeModelId?: string) =>
        callApiWrapper(apiClient.summarizeSessionApi, sessionId, activeModelId),
      getLatestSessionId: (sessionId: string) =>
        callApiWrapper(apiClient.getLatestSessionIdApi, sessionId),

      // Test function
      fetchTestProtected: () => callApiWrapper(apiClient.fetchTestProtected),
      seedSession: (targetPercentage: number) =>
        callApiWrapper(apiClient.seedSessionApi, targetPercentage),

      // Model Configuration (public endpoint, no auth required)
      getAvailableModels: () => apiClient.getAvailableModels(),

      // Chat Attachments
      getAttachmentUrl: (storageKey: string): Promise<string> =>
        callApiWrapper(apiClient.getAttachmentUrl, storageKey),

      // Auth state from useUser if needed by components
      isAuthLoading,
      authError,
      user, // Expose the user object directly
      isAuthenticated: !!user, // Provide a direct boolean for convenience
    }),
    [callApiWrapper, isAuthLoading, authError, user]
  );
};
