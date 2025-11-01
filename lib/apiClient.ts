import axios, { AxiosError } from "axios";
import { getAccessToken } from "@auth0/nextjs-auth0";
import logger from "./logger";
import {
  ExperienceItem,
  EducationItem,
  SkillItem,
  CertificationItem,
  ProjectItem,
  PublicationItem,
  AwardItem,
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
import { UpdateCvContentPayload } from "@/store/documentEditingStore/types";
import {
  ApplicationStatus,
  ApplicationPriority,
} from "@/components/dashboard/cv-management/types";

// CV Application types
export interface CvApplication {
  id: string;
  cv_metadata_id: string;
  company_name: string;
  job_title?: string | null;
  application_date: Date;
  status: string; // Note: Backend may return any string, but UI should use ApplicationStatus
  notes?: string | null;
  application_url?: string | null;
  contact_person?: string | null;
  follow_up_date?: Date | null;
  priority?: string | null; // Note: Backend may return any string, but UI should use ApplicationPriority
  source?: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCvApplicationDto {
  company_name: string;
  job_title?: string;
  application_date: string;
  status?: ApplicationStatus;
  notes?: string;
  application_url?: string;
  contact_person?: string;
  follow_up_date?: string;
  priority?: ApplicationPriority;
  source?: string;
}

export interface UpdateCvApplicationDto {
  company_name?: string;
  job_title?: string;
  application_date?: string;
  status?: ApplicationStatus;
  notes?: string;
  application_url?: string;
  contact_person?: string;
  follow_up_date?: string;
  priority?: ApplicationPriority;
  source?: string;
}

export type UiActionType =
  | "REDIRECT"
  | "SET_AGENT_SELECTOR"
  | "SHOW_SNACKBAR"
  | "UPDATE_STATE"
  | "UPDATE_PROFILE_ITEM"
  | "UPDATE_CV_SECTION"
  | "FOCUS_CV"
  | "TEMPLATE_CREATED"
  | "TEMPLATE_UPDATED";

export interface UiAction {
  id: string;
  type: UiActionType;
  payload?: Record<string, unknown>;
}

export interface AgentResponse {
  sessionId: string;
  agentMessages: ApiChatMessage[];
  status: string;
  suggestionData?: unknown;
  profileImportData?: unknown;
  activeAgent?: "Orchestrator" | "CVWriterAgent";
  uiAction?: UiAction;
}

interface ApiErrorData {
  message?: string;
  error_description?: string;
  error?: string;
  statusCode?: number;
}

export class ApiError extends Error {
  statusCode: number;
  errorData: ApiErrorData;

  constructor(
    message: string,
    statusCode: number,
    errorData: ApiErrorData = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errorData = { ...errorData, statusCode };
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL;
const NEXT_PUBLIC_AUTH0_AUDIENCE = process.env.NEXT_PUBLIC_AUTH0_AUDIENCE;

export const axiosInstance = axios.create({
  baseURL: NEXT_PUBLIC_API_URL,
});

axiosInstance.interceptors.request.use(
  async (config) => {
    // Do not attempt to add token for Auth0's own token endpoint if it were called via this instance
    if (config.url?.includes("/oauth/token")) {
      return config;
    }
    try {
      if (!NEXT_PUBLIC_AUTH0_AUDIENCE) {
        logger.error(
          "CRITICAL: NEXT_PUBLIC_AUTH0_AUDIENCE is not set in environment variables for apiClient."
        );
      }
      const tokenResponse = await getAccessToken();

      if (tokenResponse) {
        config.headers.Authorization = `Bearer ${tokenResponse}`;
      } else {
        logger.warn(
          "No access token found from getAccessToken in apiClient. Request will proceed without Authorization header."
        );
      }
    } catch (error) {
      logger.error(
        "Error fetching access token in apiClient request interceptor:",
        error
      );
    }
    return config;
  },
  (error) => {
    logger.error("Error in apiClient request interceptor setup:", error);
    return Promise.reject(error);
  }
);

axiosInstance.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const { response, request, message } = error;

    if (response) {
      const { status, data, config: requestConfig } = response;
      const errorData = data as ApiErrorData;
      const errorMessage =
        errorData?.message ||
        errorData?.error_description ||
        errorData?.error ||
        message;

      logger.error(
        `API Error: ${status} on ${requestConfig.method?.toUpperCase()} ${
          requestConfig.url
        }`,
        {
          status,
          errorMessage,
          requestUrl: requestConfig.url,
          requestMethod: requestConfig.method,
          responseData: data,
        }
      );

      return Promise.reject(new ApiError(errorMessage, status, errorData));
    } else if (request) {
      logger.error("Network Error: No response received from server.", {
        requestUrl: error.config?.url,
        requestMethod: error.config?.method,
        message,
      });
      return Promise.reject(
        new ApiError("Network Error: No response received", 503)
      );
    } else {
      logger.error("Request Setup Error:", message);
      return Promise.reject(
        new ApiError("Request Setup Error: " + message, 500)
      );
    }
  }
);

export const fetchUserProfile = async () => {
  const response = await axiosInstance.get("/api/v1/users/me/profile");
  return response.data;
};

export const bulkUpdateExperience = async (
  data: BulkUpdateExperienceDto
): Promise<ExperienceItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/experience",
    data
  );
  return response.data;
};

export const bulkUpdateEducation = async (
  data: BulkUpdateEducationDto
): Promise<EducationItem[]> => {
  logger.debug("[API Client] bulkUpdateEducation called with data:", data);
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/education",
    data
  );
  logger.debug("[API Client] bulkUpdateEducation response:", response.data);
  return response.data;
};

export const bulkUpdateSkills = async (
  data: BulkUpdateSkillsDto
): Promise<SkillItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/skills",
    data
  );
  return response.data;
};

export const bulkUpdateCertifications = async (
  data: BulkUpdateCertificationsDto
): Promise<CertificationItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/certifications",
    data
  );
  return response.data;
};

export const bulkUpdateProjects = async (
  data: BulkUpdateProjectsDto
): Promise<ProjectItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/projects",
    data
  );
  return response.data;
};

export const bulkUpdatePublications = async (
  data: BulkUpdatePublicationsDto
): Promise<PublicationItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/publications",
    data
  );
  return response.data;
};

export const bulkUpdateAwards = async (
  data: BulkUpdateAwardsDto
): Promise<AwardItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/awards",
    data
  );
  return response.data;
};

export const bulkUpdateVolunteerExperience = async (
  data: BulkUpdateVolunteerExperienceDto
): Promise<VolunteerExperienceItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/volunteer-experience",
    data
  );
  return response.data;
};

export const updateUserProfileSection = (
  sectionName: string,
  data: Record<string, unknown>
) => axiosInstance.patch(`/api/v1/users/me/profile/${sectionName}`, data);

export const requestProfileSectionSuggestions = (sectionName: string) =>
  axiosInstance.post(`/api/v1/profile/${sectionName}/sync-suggestions`, {});

export const deleteUserProfileSection = (sectionName: string) =>
  axiosInstance.delete(`/api/v1/users/me/profile/${sectionName}`);

export const addExperienceItemApi = async (
  data: CreateExperienceItemDto
): Promise<ExperienceItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/experience",
    data
  );
  return response.data;
};

export const updateExperienceItemApi = async (
  itemId: string,
  data: UpdateExperienceItemDto
): Promise<ExperienceItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/experience/${itemId}`,
    data
  );
  return response.data;
};

export const deleteExperienceItemApi = async (
  itemId: string
): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/experience/${itemId}`);
};

export const addEducationItemApi = async (
  data: CreateEducationItemDto
): Promise<EducationItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/education",
    data
  );
  return response.data;
};

export const updateEducationItemApi = async (
  itemId: string,
  data: UpdateEducationItemDto
): Promise<EducationItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/education/${itemId}`,
    data
  );
  return response.data;
};

export const deleteEducationItemApi = async (itemId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/education/${itemId}`);
};

export const addSkillItemApi = async (
  data: CreateSkillItemDto
): Promise<SkillItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/skills",
    data
  );
  return response.data;
};

export const updateSkillItemApi = async (
  itemId: string,
  data: UpdateSkillItemDto
): Promise<SkillItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/skills/${itemId}`,
    data
  );
  return response.data;
};

export const deleteSkillItemApi = async (itemId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/skills/${itemId}`);
};

export const addCertificationItemApi = async (
  data: CreateCertificationItemDto
): Promise<CertificationItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/certifications",
    data
  );
  return response.data;
};

export const updateCertificationItemApi = async (
  itemId: string,
  data: UpdateCertificationItemDto
): Promise<CertificationItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/certifications/${itemId}`,
    data
  );
  return response.data;
};

export const deleteCertificationItemApi = async (
  itemId: string
): Promise<void> => {
  await axiosInstance.delete(
    `/api/v1/users/me/profile/certifications/${itemId}`
  );
};

export const addProjectItemApi = async (
  data: CreateProjectItemDto
): Promise<ProjectItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/projects",
    data
  );
  return response.data;
};

export const updateProjectItemApi = async (
  itemId: string,
  data: UpdateProjectItemDto
): Promise<ProjectItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/projects/${itemId}`,
    data
  );
  return response.data;
};

export const deleteProjectItemApi = async (itemId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/projects/${itemId}`);
};

export const getPublicationItemsApi = async (): Promise<PublicationItem[]> => {
  const response = await axiosInstance.get(
    "/api/v1/users/me/profile/publications"
  );
  return response.data;
};

export const addPublicationItemApi = async (
  data: CreatePublicationItemDto
): Promise<PublicationItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/publications",
    data
  );
  return response.data;
};

export const updatePublicationItemApi = async (
  itemId: string,
  data: UpdatePublicationItemDto
): Promise<PublicationItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/publications/${itemId}`,
    data
  );
  return response.data;
};

export const deletePublicationItemApi = async (
  itemId: string
): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/publications/${itemId}`);
};

export const addAwardItemApi = async (
  data: CreateAwardDto
): Promise<AwardItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/awards",
    data
  );
  return response.data;
};

export const updateAwardItemApi = async (
  itemId: string,
  data: UpdateAwardDto
): Promise<AwardItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/awards/${itemId}`,
    data
  );
  return response.data;
};

export const deleteAwardItemApi = async (itemId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/awards/${itemId}`);
};

export const addVolunteerExperienceItemApi = async (
  data: CreateVolunteerExperienceItemDto
): Promise<VolunteerExperienceItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/volunteer-experience",
    data
  );
  return response.data;
};

export const updateVolunteerExperienceItemApi = async (
  itemId: string,
  data: UpdateVolunteerExperienceItemDto
): Promise<VolunteerExperienceItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/volunteer-experience/${itemId}`,
    data
  );
  return response.data;
};

export const deleteVolunteerExperienceItemApi = async (
  itemId: string
): Promise<void> => {
  await axiosInstance.delete(
    `/api/v1/users/me/profile/volunteer-experience/${itemId}`
  );
};

export const fetchCvs = (params?: Record<string, unknown>) =>
  axiosInstance.get("/api/v1/cvs", { params });

export const fetchCvById = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}`);

export const fetchCvWithTemplate = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}/view`);

export const finalizeCvPdf = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/finalize-pdf`, {});

export const getCvDownloadUrl = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}/download-url`);

export const updateCvMetadata = (cvId: string, data: Record<string, unknown>) =>
  axiosInstance.put(`/api/v1/cvs/${cvId}`, data);

export const patchCvMetadata = async (
  cvId: string,
  data: Partial<{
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
  const response = await axiosInstance.patch(`/api/v1/cvs/${cvId}`, data);
  return response.data;
};

export const deleteCv = (cvId: string) =>
  axiosInstance.delete(`/api/v1/cvs/${cvId}`);

export const archiveCv = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/archive`);

// CV Application API functions
export const createApplication = async (
  cvId: string,
  data: CreateCvApplicationDto
): Promise<CvApplication> => {
  const response = await axiosInstance.post(
    `/api/v1/cvs/${cvId}/applications`,
    data
  );
  return response.data;
};

export const listApplications = async (
  cvId: string
): Promise<CvApplication[]> => {
  const response = await axiosInstance.get(`/api/v1/cvs/${cvId}/applications`);
  return response.data;
};

export const updateApplication = async (
  cvId: string,
  applicationId: string,
  data: UpdateCvApplicationDto
): Promise<CvApplication> => {
  const response = await axiosInstance.patch(
    `/api/v1/cvs/${cvId}/applications/${applicationId}`,
    data
  );
  return response.data;
};

export const deleteApplication = async (
  cvId: string,
  applicationId: string
): Promise<void> => {
  await axiosInstance.delete(
    `/api/v1/cvs/${cvId}/applications/${applicationId}`
  );
};

export const duplicateCv = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/duplicate`);

export const updateCvCustomization = (
  cvId: string,
  customization: {
    style_overrides?: Record<string, unknown>;
    section_visibility?: Record<string, boolean>;
    template_id?: string;
  }
) => axiosInstance.put(`/api/v1/cvs/${cvId}/customization`, customization);

export const updateCvContent = (
  cvId: string,
  content: UpdateCvContentPayload
) => {
  return axiosInstance.put(`/api/v1/cvs/${cvId}/content`, content);
};

export const updateCvStatus = (cvId: string, status: string) =>
  axiosInstance.patch(`/api/v1/cvs/${cvId}/status`, { status });

export const fetchTemplates = () => axiosInstance.get("/api/v1/templates");

export const fetchTemplateById = (templateId: string) =>
  axiosInstance.get(`/api/v1/templates/${templateId}`);

export const updateTemplate = (
  templateId: string,
  data: Record<string, unknown>
) => axiosInstance.patch(`/api/v1/templates/${templateId}`, data);

export const deleteTemplate = (templateId: string) =>
  axiosInstance.delete(`/api/v1/templates/${templateId}`);

export const duplicateTemplate = (
  templateId: string,
  data?: { name?: string }
) => axiosInstance.post(`/api/v1/templates/${templateId}/duplicate`, data);

export const createCheckoutSession = (planId: string) =>
  axiosInstance.post("/api/v1/subscriptions/create-checkout-session", {
    planId,
  });

export const getSubscriptionStatus = () =>
  axiosInstance.get("/api/v1/subscriptions/status");

export interface InvokeAgentPayloadContext {
  cvId?: string;
  cvName?: string;
  templateId?: string;
  jobTitle?: string;
  companyName?: string;
  jobDescription?: string;
  jobPostUrl?: string;
}

export interface InvokeAgentPayload {
  target_agent_id?: string;
  session_id?: string;
  user_message?: string;
  model_group?: "fast" | "quality";
  provider?: string;
  context?: InvokeAgentPayloadContext;
  setActiveAgent?: boolean;
}

export const createTask = async (
  payload: InvokeAgentPayload,
  file?: File
): Promise<{ taskId: string }> => {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (key === "context" && value) {
      formData.append(key, JSON.stringify(value));
    } else if (value !== undefined && value !== null) {
      formData.append(key, String(value));
    }
  });

  if (file) {
    formData.append("file", file);
  }

  const response = await axiosInstance.post("/api/v1/agent/tasks", formData);
  return response.data;
};

export const cancelTask = async (taskId: string): Promise<void> => {
  await axiosInstance.post(`/api/v1/agent/tasks/${taskId}/cancel`);
};

export const getAuthToken = async (): Promise<string | null> => {
  try {
    const tokenResponse = await getAccessToken();
    if (tokenResponse) {
      return tokenResponse;
    }
    logger.warn("Could not retrieve a valid access token.");
    return null;
  } catch (error) {
    logger.error("Error fetching access token:", error);
    return null;
  }
};

export interface ActiveContext {
  cvId?: string | null;
  cvName?: string | null;
  templateId?: string | null;
  jobTitle?: string | null;
  companyName?: string | null;
  jobDescription?: string | null;
  jobPostUrl?: string | null;
}

export interface ApiSessionSummary {
  id: string;
  titlePreview: string;
  lastActivity: string;
  messageCount?: number;
  lastAgentId?: string | null;
  activeContext?: ActiveContext;
  activeContextUpdatedAt?: string;
}

export interface ApiChatMessage {
  id: string;
  role: "USER" | "AGENT" | "SYSTEM" | "ERROR" | "TOOL_RESULT" | "TOOL_CALL";
  content: string | Record<string, unknown>;
  timestamp: string;
  agent_type: string | null;
  metadata:
    | ({
        totalTokens?: number;
        context?: ActiveContext;
        contextChangeEvent?: boolean;
        previousContext?: ActiveContext;
      } & Record<string, unknown>)
    | null;
  elapsed_time?: number | null;
  credits_used?: number | null;
}

/**
 * Fetches all chat session summaries for the authenticated user.
 * The backend should handle user scoping based on the Auth0 token.
 */
export const getUserChatSessions = async (): Promise<ApiSessionSummary[]> => {
  const response = await axiosInstance.get<ApiSessionSummary[]>(
    "/api/v1/chat/sessions"
  );
  return response.data;
};

/**
 * Fetches all messages for a specific chat session.
 * The backend should handle user scoping based on the Auth0 token.
 * @param sessionId The ID of the chat session.
 */
export const getChatMessagesForSession = async (
  sessionId: string
): Promise<ApiChatMessage[]> => {
  const response = await axiosInstance.get<ApiChatMessage[]>(
    `/api/v1/chat/sessions/${sessionId}`
  );
  return response.data;
};

export const summarizeSessionApi = async (
  sessionId: string,
  activeModelId?: string
): Promise<{ newSessionId: string }> => {
  const response = await axiosInstance.post<{ newSessionId: string }>(
    "/api/v1/agent/tasks/summarize",
    { session_id: sessionId, active_model_id: activeModelId }
  );
  return response.data;
};

export const getLatestSessionIdApi = async (
  sessionId: string
): Promise<{ sessionId: string }> => {
  const response = await axiosInstance.get<{ sessionId: string }>(
    `/api/v1/chat/sessions/${sessionId}/latest`
  );
  return response.data;
};

export const fetchTestProtected = () =>
  axiosInstance.get("/api/v1/test/protected");

// Billing API methods
import type {
  Transaction,
  BillingConfigDto,
  TransactionCategory,
} from "@/types/billing.types";

/**
 * Get the current balance for the authenticated user
 * @returns Object containing balance in cents
 */
export const getBalance = async (): Promise<{ balanceCents: number }> => {
  const response = await axiosInstance.get<{ balanceCents: number }>(
    "/api/v1/billing/balance"
  );
  return response.data;
};

/**
 * Get transaction history for the authenticated user
 * @param limit Maximum number of transactions to return (default: 50)
 * @param offset Offset for pagination (default: 0)
 * @param category Optional filter by transaction category
 * @returns Array of transactions
 */
export const getTransactions = async (
  limit: number = 50,
  offset: number = 0,
  category: TransactionCategory | "ALL" = "ALL"
): Promise<Transaction[]> => {
  const params: Record<string, string | number> = { limit, offset, category };

  const response = await axiosInstance.get<Transaction[]>(
    "/api/v1/billing/transactions",
    { params }
  );
  return response.data;
};

/**
 * Get billing configuration including funding options
 * @returns Billing configuration with funding options and price IDs
 */
export const getBillingConfig = async (): Promise<BillingConfigDto> => {
  const response = await axiosInstance.get<BillingConfigDto>(
    "/api/v1/billing/config"
  );
  return response.data;
};

/**
 * Create a one-time purchase checkout session
 * @param priceId Paddle price ID for the credit package
 * @returns Object containing transaction ID and checkout URL
 */
export const createOneTimePurchaseCheckout = async (
  priceId: string
): Promise<{ transactionId: string; checkoutUrl: string }> => {
  const response = await axiosInstance.post<{
    transactionId: string;
    checkoutUrl: string;
  }>("/api/v1/billing/checkout", { priceId });
  return response.data;
};

/**
 * Create a Paddle checkout session for purchasing credits
 * @param data Object containing the Paddle price ID
 * @returns Object containing the checkout URL
 */

// Subscription API methods
import type {
  Subscription,
  SubscriptionTierConfig,
} from "@/types/billing.types";

/**
 * Get the current active subscription for the authenticated user
 * @returns Object containing subscription and tier configuration
 */
export const getCurrentSubscription = async (): Promise<{
  subscription: Subscription | null;
  tierConfig: SubscriptionTierConfig;
}> => {
  const response = await axiosInstance.get<{
    subscription: Subscription | null;
    tierConfig: SubscriptionTierConfig;
  }>("/api/v1/subscription/current");
  return response.data;
};

/**
 * Get subscription history for the authenticated user
 * @returns Array of all subscriptions (including canceled)
 */
export const getSubscriptionHistory = async (): Promise<Subscription[]> => {
  const response = await axiosInstance.get<Subscription[]>(
    "/api/v1/subscription/history"
  );
  return response.data;
};

/**
 * Create a subscription checkout session
 * @param priceId Paddle price ID for the subscription plan
 * @returns Object containing the transaction ID and checkout URL
 */
export const createSubscriptionCheckout = async (
  priceId: string
): Promise<{ transactionId: string; checkoutUrl: string }> => {
  const response = await axiosInstance.post<{
    transactionId: string;
    checkoutUrl: string;
  }>("/api/v1/subscription/checkout", { priceId });
  return response.data;
};

/**
 * Cancel the current subscription (effective at end of billing period)
 * @returns Success message
 */
export const cancelSubscription = async (): Promise<{ message: string }> => {
  const response = await axiosInstance.post<{ message: string }>(
    "/api/v1/subscription/cancel"
  );
  return response.data;
};

/**
 * Reactivate a canceled subscription
 * @returns Success message
 */
export const reactivateSubscription = async (): Promise<{
  message: string;
}> => {
  const response = await axiosInstance.post<{ message: string }>(
    "/api/v1/subscription/reactivate"
  );
  return response.data;
};

/**
 * Update subscription to a different plan
 * @param newPriceId New Paddle price ID
 * @returns Success message
 */
export const updateSubscriptionPlan = async (
  newPriceId: string
): Promise<{ message: string }> => {
  const response = await axiosInstance.post<{ message: string }>(
    "/api/v1/subscription/update-plan",
    { newPriceId }
  );
  return response.data;
};

/**
 * Get Paddle subscription management URL
 * @returns Object containing the management URL
 */
export const getSubscriptionManagementUrl = async (): Promise<{
  managementUrl: string;
}> => {
  const response = await axiosInstance.get<{ managementUrl: string }>(
    "/api/v1/subscription/management-url"
  );
  return response.data;
};

/**
 * Get all available subscription tiers with pricing and Paddle price IDs
 * @returns Array of subscription tier configurations
 */
export const getSubscriptionTiers = async (): Promise<
  SubscriptionTierConfig[]
> => {
  const response = await axiosInstance.get<SubscriptionTierConfig[]>(
    "/api/v1/subscription/tiers"
  );
  return response.data;
};

// Model Configuration API methods
import type { ModelConfig } from "@/types/modelConfig";

/**
 * Get available LLM models from backend configuration
 * This is a public endpoint that returns models based on configured providers
 * @returns Array of available model configurations
 */
export const getAvailableModels = async (): Promise<ModelConfig[]> => {
  const response = await axios.get<ModelConfig[]>(
    `${NEXT_PUBLIC_API_URL}/api/v1/models-config`
  );
  return response.data;
};

export const seedSessionApi = async (
  targetPercentage: number
): Promise<{ sessionId: string }> => {
  const response = await axiosInstance.post("/api/v1/testing/seed-session", {
    targetPercentage,
  });
  return response.data;
};

/**
 * Get a signed download URL for a chat attachment
 * @param storageKey The storage path/key of the attachment
 * @returns The signed download URL
 */
export const getAttachmentUrl = async (storageKey: string): Promise<string> => {
  const response = await axiosInstance.get<{ url: string }>(
    `/api/v1/agent/tasks/attachments`,
    { params: { key: storageKey } }
  );
  return response.data.url;
};
