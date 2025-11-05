import { useUser } from "@auth0/nextjs-auth0";
import { useCallback, useMemo } from "react";
import * as apiClient from "@/lib/api";
import { updateCvContent as updateCvContentApi } from "@/lib/api";
import logger from "@/lib/logger";
import {
  AwardItem,
  ExperienceItem,
  EducationItem,
  SkillItem,
  CertificationItem,
  ProjectItem,
  PublicationItem,
  VolunteerExperienceItem,
} from "@/store/profileSlices/types";

import {
  CreateExperienceItemDto,
  UpdateExperienceItemDto,
} from "@/lib/validation/schemas/experienceSchema";
import {
  CreateEducationItemDto,
  UpdateEducationItemDto,
} from "@/lib/validation/schemas/educationSchema";
import {
  CreateSkillItemDto,
  UpdateSkillItemDto,
} from "@/lib/validation/schemas/skillSchema";
import {
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
} from "@/lib/validation/schemas/certificationSchema";
import {
  CreateProjectItemDto,
  UpdateProjectItemDto,
} from "@/lib/validation/schemas/projectSchema";
import {
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
} from "@/lib/validation/schemas/publicationSchema";
import {
  CreateAwardDto,
  UpdateAwardDto,
} from "@/lib/validation/schemas/awardSchema";
import {
  CreateVolunteerExperienceItemDto,
  UpdateVolunteerExperienceItemDto,
} from "@/lib/validation/schemas/volunteerExperienceSchema";
import {
  BulkUpdateExperienceDto,
  BulkUpdateEducationDto,
  BulkUpdateSkillsDto,
  BulkUpdateCertificationsDto,
  BulkUpdateProjectsDto,
  BulkUpdatePublicationsDto,
  BulkUpdateAwardsDto,
  BulkUpdateVolunteerExperienceDto,
} from "@/components/dashboard/profile/types/profile.dto.types";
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
      // It's crucial to get the latest `isLoading` and `user` state from the hook
      // for each call, rather than relying on the hook's initial render state.
      // This can be achieved by ensuring `useUser()` provides up-to-date values
      // or by re-evaluating `isAuthLoading` and `user` if this function were part of
      // a component re-render cycle. For a hook like this, `isAuthLoading` and `user`
      // from the hook's scope should update automatically when Auth0 state changes.

      if (isAuthLoading) {
        // Wait for auth to complete.
        // Consider a more robust loading state management for production.
        logger.debug("useApiClient: Auth is loading, waiting...");
        await new Promise<void>((resolve) => {
          const intervalId = setInterval(() => {
            // This check relies on `isAuthLoading` being updated by the `useUser` hook.
            // If `useUser` doesn't re-render this hook context when `isAuthLoading` changes,
            // this might not work as expected. However, standard hook behavior should cover this.
            if (!isAuthLoading) {
              clearInterval(intervalId);
              resolve();
            }
          }, 50);
        });
        logger.debug("useApiClient: Auth loading complete.");
      }

      // Re-check user status *after* auth loading is confirmed to be false.
      // The `user` object from `useUser()` should be up-to-date now.
      if (!user) {
        logger.error(
          "useApiClient: User is not authenticated after auth loading. API call aborted."
        );
        throw new Error("UserNotAuthenticated"); // This can be a custom error type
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
      // User Profile
      fetchUserProfile: () => callApiWrapper(apiClient.fetchUserProfile),
      updateUserProfileSection: (
        sectionName: string,
        data: Record<string, unknown>
      ) =>
        callApiWrapper(apiClient.updateUserProfileSection, sectionName, data),
      requestProfileSectionSuggestions: (sectionName: string) =>
        callApiWrapper(apiClient.requestProfileSectionSuggestions, sectionName),
      deleteUserProfileSection: (sectionName: string) =>
        callApiWrapper(apiClient.deleteUserProfileSection, sectionName),

      // Profile Experience Items
      addExperienceItem: (data: CreateExperienceItemDto) =>
        callApiWrapper(apiClient.addExperienceItemApi, data),
      updateExperienceItem: (itemId: string, data: UpdateExperienceItemDto) =>
        callApiWrapper(apiClient.updateExperienceItemApi, itemId, data),
      deleteExperienceItem: (itemId: string) =>
        callApiWrapper(apiClient.deleteExperienceItemApi, itemId),

      // Profile Education Items
      addEducationItem: (data: CreateEducationItemDto) =>
        callApiWrapper(apiClient.addEducationItemApi, data),
      updateEducationItem: (itemId: string, data: UpdateEducationItemDto) =>
        callApiWrapper(apiClient.updateEducationItemApi, itemId, data),
      deleteEducationItem: (itemId: string) =>
        callApiWrapper(apiClient.deleteEducationItemApi, itemId),

      // Profile Skill Items
      addSkillItem: (data: CreateSkillItemDto) =>
        callApiWrapper(apiClient.addSkillItemApi, data),
      updateSkillItem: (itemId: string, data: UpdateSkillItemDto) =>
        callApiWrapper(apiClient.updateSkillItemApi, itemId, data),
      deleteSkillItem: (itemId: string) =>
        callApiWrapper(apiClient.deleteSkillItemApi, itemId),

      // Profile Certification Items
      addCertificationItem: (data: CreateCertificationItemDto) =>
        callApiWrapper(apiClient.addCertificationItemApi, data),
      updateCertificationItem: (
        itemId: string,
        data: UpdateCertificationItemDto
      ) => callApiWrapper(apiClient.updateCertificationItemApi, itemId, data),
      deleteCertificationItem: (itemId: string) =>
        callApiWrapper(apiClient.deleteCertificationItemApi, itemId),

      // Profile Project Items
      addProjectItem: (data: CreateProjectItemDto) =>
        callApiWrapper(apiClient.addProjectItemApi, data),
      updateProjectItem: (itemId: string, data: UpdateProjectItemDto) =>
        callApiWrapper(apiClient.updateProjectItemApi, itemId, data),
      deleteProjectItem: (itemId: string) =>
        callApiWrapper(apiClient.deleteProjectItemApi, itemId),

      // Profile Publication Items
      getPublicationItems: () =>
        // Assuming PublicationItem[] is the return type from getPublicationItemsApi
        callApiWrapper(apiClient.getPublicationItemsApi),
      addPublicationItem: (
        data: CreatePublicationItemDto // Assuming PublicationItem is the return type
      ) => callApiWrapper(apiClient.addPublicationItemApi, data),
      updatePublicationItem: (
        itemId: string,
        data: UpdatePublicationItemDto // Assuming PublicationItem is the return type
      ) => callApiWrapper(apiClient.updatePublicationItemApi, itemId, data),
      deletePublicationItem: (itemId: string) =>
        callApiWrapper(apiClient.deletePublicationItemApi, itemId),

      // Profile Award Items
      addAwardItem: (data: CreateAwardDto): Promise<AwardItem> =>
        callApiWrapper(apiClient.addAwardItemApi, data), // Ensure Promise<AwardItem> matches apiClient return
      updateAwardItem: (
        itemId: string,
        data: UpdateAwardDto
      ): Promise<AwardItem> => // Ensure Promise<AwardItem>
        callApiWrapper(apiClient.updateAwardItemApi, itemId, data),
      deleteAwardItem: (itemId: string): Promise<void> =>
        callApiWrapper(apiClient.deleteAwardItemApi, itemId),

      // Profile Volunteer Experience Items
      addVolunteerExperienceItem: (data: CreateVolunteerExperienceItemDto) =>
        callApiWrapper(apiClient.addVolunteerExperienceItemApi, data),
      updateVolunteerExperienceItem: (
        itemId: string,
        data: UpdateVolunteerExperienceItemDto
      ) =>
        callApiWrapper(
          apiClient.updateVolunteerExperienceItemApi,
          itemId,
          data
        ),
      deleteVolunteerExperienceItem: (itemId: string) =>
        callApiWrapper(apiClient.deleteVolunteerExperienceItemApi, itemId),

      // Profile Bulk Update
      bulkUpdateExperience: (
        data: BulkUpdateExperienceDto
      ): Promise<ExperienceItem[]> =>
        callApiWrapper(apiClient.bulkUpdateExperience, data),
      bulkUpdateEducation: (
        data: BulkUpdateEducationDto
      ): Promise<EducationItem[]> =>
        callApiWrapper(apiClient.bulkUpdateEducation, data),
      bulkUpdateSkills: (data: BulkUpdateSkillsDto): Promise<SkillItem[]> =>
        callApiWrapper(apiClient.bulkUpdateSkills, data),
      bulkUpdateCertifications: (
        data: BulkUpdateCertificationsDto
      ): Promise<CertificationItem[]> =>
        callApiWrapper(apiClient.bulkUpdateCertifications, data),
      bulkUpdateProjects: (
        data: BulkUpdateProjectsDto
      ): Promise<ProjectItem[]> =>
        callApiWrapper(apiClient.bulkUpdateProjects, data),
      bulkUpdatePublications: (
        data: BulkUpdatePublicationsDto
      ): Promise<PublicationItem[]> =>
        callApiWrapper(apiClient.bulkUpdatePublications, data),
      bulkUpdateAwards: (data: BulkUpdateAwardsDto): Promise<AwardItem[]> =>
        callApiWrapper(apiClient.bulkUpdateAwards, data),
      bulkUpdateVolunteerExperience: (
        data: BulkUpdateVolunteerExperienceDto
      ): Promise<VolunteerExperienceItem[]> =>
        callApiWrapper(apiClient.bulkUpdateVolunteerExperience, data),

      // CVs
      fetchCvs: (params?: Record<string, unknown>) =>
        callApiWrapper(apiClient.fetchCvs, params),
      fetchCvById: (cvId: string) =>
        callApiWrapper(apiClient.fetchCvById, cvId),
      fetchCvWithTemplate: (cvId: string) =>
        callApiWrapper(apiClient.fetchCvWithTemplate, cvId),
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
