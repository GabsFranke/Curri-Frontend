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
} from "@/components/features/profile/types/profile.dto.types";

export type UiActionType =
  | "REDIRECT"
  | "SET_AGENT_SELECTOR"
  | "SHOW_SNACKBAR"
  | "UPDATE_STATE";

export interface UiAction {
  type: UiActionType;
  payload?: Record<string, unknown>;
}

export interface AgentResponse {
  sessionId: string;
  agentMessages: ApiChatMessage[];
  status: string;
  suggestionData?: unknown;
  profileImportSuggestions?: unknown;
  activeAgent?: "Orchestrator" | "CVWriterAgent";
  uiAction?: UiAction;
}

interface ApiErrorData {
  message?: string;
  error_description?: string;
  error?: string;
}

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL;
const NEXT_PUBLIC_AUTH0_AUDIENCE = process.env.NEXT_PUBLIC_AUTH0_AUDIENCE;

const axiosInstance = axios.create({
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

      if (tokenResponse && typeof tokenResponse === "string") {
        config.headers.Authorization = `Bearer ${tokenResponse}`;
      } else if (
        tokenResponse &&
        typeof tokenResponse === "object" &&
        "accessToken" in tokenResponse
      ) {
        config.headers.Authorization = `Bearer ${tokenResponse.accessToken}`;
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

      switch (status) {
        case 400:
          break;
        case 401:
          logger.warn(
            "Unauthorized: Session may have expired or token is invalid. Consider redirecting to login or refreshing token.",
            data
          );
          break;
        case 403:
          logger.warn(
            "Forbidden: You do not have permission to access this resource.",
            data
          );
          break;
        case 404:
          logger.warn(
            "Not Found: The requested resource could not be found.",
            data
          );
          break;
        case 429:
          logger.warn("Too Many Requests: Please try again later.", data);
          break;
        case 500:
        case 502:
        case 503:
        case 504:
          logger.error(
            "Server Error: An unexpected error occurred on the server.",
            data
          );
          break;
        default:
          logger.error(`Unhandled API Error Status: ${status}`, data);
      }
    } else if (request) {
      logger.error("Network Error: No response received from server.", {
        requestUrl: error.config?.url,
        requestMethod: error.config?.method,
        message,
      });
    } else {
      logger.error("Request Setup Error:", message);
    }

    return Promise.reject(error);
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
  console.log("[API Client] bulkUpdateEducation called with data:", data);
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/education",
    data
  );
  console.log("[API Client] bulkUpdateEducation response:", response.data);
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

export const deleteCv = (cvId: string) =>
  axiosInstance.delete(`/api/v1/cvs/${cvId}`);

export const archiveCv = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/archive`);

export const duplicateCv = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/duplicate`);

export const fetchTemplates = () => axiosInstance.get("/api/v1/templates");

export const createCheckoutSession = (planId: string) =>
  axiosInstance.post("/api/v1/subscriptions/create-checkout-session", {
    planId,
  });

export const getSubscriptionStatus = () =>
  axiosInstance.get("/api/v1/subscriptions/status");

export interface InvokeAgentPayload {
  target_agent_id?: string;
  session_id?: string;
  user_message?: string;
  selected_model_group: "fast" | "quality";
  currentCvId?: string;
  currentTemplateId?: string;
  jobTitleContext?: string;
  additionalContext?: Record<string, unknown>;
  jobDescription?: string;
  templateId?: string;
}

export const invokeAgent = (payload: InvokeAgentPayload, file?: File) => {
  const {
    target_agent_id,
    session_id,
    user_message,
    selected_model_group,
    currentCvId,
    currentTemplateId,
    jobTitleContext,
    additionalContext,
    jobDescription,
    templateId,
  } = payload;

  const backendContext: Record<string, unknown> = { ...additionalContext };

  if (currentCvId) {
    backendContext.currentCvId = currentCvId;
  }
  if (currentTemplateId) {
    backendContext.templateId = currentTemplateId;
  }
  if (jobTitleContext) {
    backendContext.jobTitleContext = jobTitleContext;
  }

  const dataForBackend: Record<string, unknown> = {
    sessionId: session_id,
    userMessage: user_message,
    selectedModelGroup: selected_model_group,
    context:
      Object.keys(backendContext).length > 0 ? backendContext : undefined,
    jobDescription: jobDescription,
    templateId: templateId,
    target_agent_id: target_agent_id,
  };

  let endpoint = "/api/v1/agent/orchestrator/invoke";
  if (target_agent_id && target_agent_id !== "orchestrator") {
    endpoint = `/api/v1/agent/${target_agent_id}/invoke`;
  }

  if (file) {
    const formData = new FormData();
    Object.keys(dataForBackend).forEach((key) => {
      const K = key as keyof typeof dataForBackend;
      if (dataForBackend[K] !== undefined) {
        if (K === "context") {
          formData.append(K, JSON.stringify(dataForBackend[K]));
        } else {
          formData.append(K, String(dataForBackend[K]));
        }
      }
    });
    formData.append("file", file);
    return axiosInstance.post(endpoint, formData);
  }

  const jsonPayload: Record<string, unknown> = {};
  Object.keys(dataForBackend).forEach((key) => {
    const K = key as keyof typeof dataForBackend;
    if (dataForBackend[K] !== undefined) {
      jsonPayload[K] = dataForBackend[K];
    }
  });
  return axiosInstance.post(endpoint, jsonPayload);
};

export interface ApiSessionSummary {
  id: string;
  titlePreview: string;
  lastActivity: string;
  messageCount?: number;
  lastAgentType?: string | null;
}

export interface ApiChatMessage {
  id: string;
  role: "USER" | "AGENT" | "SYSTEM" | "ERROR" | "TOOL_RESULT" | "TOOL_CALL";
  content: string | Record<string, unknown>;
  timestamp: string;
  agent_type: string | null;
  metadata: Record<string, unknown> | null;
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

export const fetchTestProtected = () =>
  axiosInstance.get("/api/v1/test/protected");
