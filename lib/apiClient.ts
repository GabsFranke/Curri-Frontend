import axios, { AxiosError } from "axios";
import { getAccessToken } from "@auth0/nextjs-auth0";
import logger from "./logger";
import {
  ExperienceItem,
  CreateExperienceItemDto,
  UpdateExperienceItemDto,
  EducationItem,
  CreateEducationItemDto,
  UpdateEducationItemDto,
  SkillItem,
  CreateSkillItemDto,
  UpdateSkillItemDto,
  CertificationItem,
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
  ProjectItem,
  CreateProjectItemDto,
  UpdateProjectItemDto,
  PublicationItem,
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
  AwardItem,
  CreateAwardDto,
  UpdateAwardDto,
  VolunteerExperienceItem,
  CreateVolunteerExperienceItemDto,
  UpdateVolunteerExperienceItemDto,
} from "@/store/profileSlices/types";

// Define a type for common API error responses
interface ApiErrorData {
  message?: string;
  error_description?: string;
  error?: string;
  // Add other common error fields if your API consistently uses them
}

// Ensure your environment variables are set up, e.g., in .env.local
const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL;
const NEXT_PUBLIC_AUTH0_AUDIENCE = process.env.NEXT_PUBLIC_AUTH0_AUDIENCE;

// Create a single axios instance
const axiosInstance = axios.create({
  baseURL: NEXT_PUBLIC_API_URL,
});

// --- Axios Interceptors ---

// Request Interceptor to add Auth0 token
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
        // Potentially throw an error here or let the request proceed without a token
        // For now, we'll let it proceed and the backend should reject if it requires auth
      }
      const tokenResponse = await getAccessToken();

      if (tokenResponse && typeof tokenResponse === "string") {
        // Auth0 SDK v3+ returns string directly
        config.headers.Authorization = `Bearer ${tokenResponse}`;
      } else if (
        tokenResponse &&
        typeof tokenResponse === "object" &&
        "accessToken" in tokenResponse
      ) {
        // Older SDK or different flow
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
      // Depending on the error, you might want to prevent the request
      // For now, we log and let it proceed; the backend will likely reject with 401
    }
    return config;
  },
  (error) => {
    logger.error("Error in apiClient request interceptor setup:", error);
    return Promise.reject(error);
  }
);

// Response Interceptor for global error handling
axiosInstance.interceptors.response.use(
  (response) => response, // Pass through successful responses
  (error: AxiosError) => {
    const { response, request, message } = error;

    if (response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      const { status, data, config: requestConfig } = response;
      const errorData = data as ApiErrorData; // Use the defined type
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
          // Specific handling for Bad Request if needed, e.g., validation errors
          // console.error("Bad Request. Please check your input.", data);
          break;
        case 401:
          // Handle Unauthorized: e.g. token expired, invalid, or not provided
          // This could trigger a logout or a token refresh attempt if not handled by Auth0 SDK automatically
          logger.warn(
            "Unauthorized: Session may have expired or token is invalid. Consider redirecting to login or refreshing token.",
            data
          );
          // You might want to throw a custom error or navigate the user
          // For now, we re-throw the original error after logging.
          break;
        case 403:
          // Handle Forbidden: User is authenticated but lacks permission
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
      // The request was made but no response was received
      logger.error("Network Error: No response received from server.", {
        requestUrl: error.config?.url,
        requestMethod: error.config?.method,
        message,
      });
    } else {
      // Something happened in setting up the request that triggered an Error
      logger.error("Request Setup Error:", message);
    }

    return Promise.reject(error); // Re-throw the error to be caught by the calling function
  }
);

// --- API call functions ---
// Token is now automatically handled by the request interceptor.

// User Profile
export const fetchUserProfile = async () => {
  const response = await axiosInstance.get("/api/v1/users/me/profile");
  return response.data;
};

export const updateUserProfileSection = (
  sectionName: string,
  data: Record<string, unknown>
) => axiosInstance.patch(`/api/v1/users/me/profile/${sectionName}`, data);

export const requestProfileSectionSuggestions = (sectionName: string) =>
  axiosInstance.post(`/api/v1/profile/${sectionName}/sync-suggestions`, {});

// Profile Experience Items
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

// Profile Education Items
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

// Profile Skill Items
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

// Profile Certification Items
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

// Profile Project Items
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

// Profile Publication Items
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

// Profile Award Items
export const addAwardItemApi = async (
  data: CreateAwardDto // Assuming CreateAwardDto from types.ts matches backend needs
): Promise<AwardItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/awards",
    data
  );
  return response.data;
};

export const updateAwardItemApi = async (
  itemId: string,
  data: UpdateAwardDto // Assuming UpdateAwardDto from types.ts matches backend needs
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

// Profile Volunteer Experience Items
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

// CVs
export const fetchCvs = (params?: Record<string, unknown>) =>
  axiosInstance.get("/api/v1/cvs", { params });

export const fetchCvById = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}`);

export const finalizeCvPdf = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/finalize-pdf`, {});

export const getCvDownloadUrl = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}/download`);

export const updateCvMetadata = (cvId: string, data: Record<string, unknown>) =>
  axiosInstance.patch(`/api/v1/cvs/${cvId}`, data);

export const deleteCv = (cvId: string) =>
  axiosInstance.delete(`/api/v1/cvs/${cvId}`);

// Templates
export const fetchTemplates = () => axiosInstance.get("/api/v1/templates");

// Subscriptions
export const createCheckoutSession = (planId: string) =>
  axiosInstance.post("/api/v1/subscriptions/create-checkout-session", {
    planId,
  });

export const getSubscriptionStatus = () =>
  axiosInstance.get("/api/v1/subscriptions/status");

// Agent Invocation
export const invokeAgent = (
  payload: {
    target_agent_id?: string;
    session_id?: string;
    user_message?: string;
    context?: Record<string, unknown>;
    selected_model_group: "fast" | "quality";
    jobDescription?: string;
    templateId?: string;
  },
  file?: File
) => {
  const dataPayload = { ...payload };
  let endpoint = "/api/v1/agent/orchestrator/invoke"; // Default to orchestrator

  if (payload.target_agent_id && payload.target_agent_id !== "orchestrator") {
    endpoint = `/api/v1/agent/${payload.target_agent_id}/invoke`;
  }

  if (file) {
    const formData = new FormData();
    // Append common fields from dataPayload
    if (dataPayload.session_id)
      formData.append("sessionId", dataPayload.session_id);
    if (dataPayload.jobDescription)
      formData.append("jobDescription", dataPayload.jobDescription);
    if (dataPayload.user_message)
      formData.append("userMessage", dataPayload.user_message);
    if (dataPayload.templateId)
      formData.append("templateId", dataPayload.templateId);
    formData.append("selected_model_group", dataPayload.selected_model_group);
    if (dataPayload.context)
      formData.append("context", JSON.stringify(dataPayload.context));
    if (dataPayload.target_agent_id)
      formData.append("target_agent_id", dataPayload.target_agent_id);
    formData.append("file", file);
    // Headers for FormData are handled by Axios, Authorization by interceptor
    return axiosInstance.post(endpoint, formData);
  }
  // Headers for JSON are handled by Axios, Authorization by interceptor
  return axiosInstance.post(endpoint, dataPayload);
};

// Test function for backend's /test/protected endpoint
export const fetchTestProtected = () =>
  axiosInstance.get("/api/v1/test/protected");

// It's generally better to export individual functions rather than the instance,
// to ensure consistent usage with token handling.
// export default axiosInstance;
