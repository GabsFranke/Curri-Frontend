import axios, { AxiosRequestConfig } from "axios";

// Ensure your environment variables are set up, e.g., in .env.local
const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL;

// Create a single axios instance
const axiosInstance = axios.create({
  baseURL: NEXT_PUBLIC_API_URL,
});

// Helper to create headers with optional token
const createAuthHeaders = (token?: string): AxiosRequestConfig["headers"] => {
  const headers: AxiosRequestConfig["headers"] = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
};

// Helper to create headers for FormData with optional token
const createAuthHeadersWithFormData = (
  token?: string
): AxiosRequestConfig["headers"] => {
  const headers: AxiosRequestConfig["headers"] = {
    // Axios will set Content-Type for FormData automatically if not specified,
    // or you can explicitly set it if needed, but often it's better to let Axios handle it.
    // 'Content-Type': 'multipart/form-data',
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
};

// --- API call functions ---
// Each function now requires the Auth0 access token as the first argument.

// User Profile
export const fetchUserProfile = (token: string) =>
  axiosInstance.get("/api/v1/users/me/profile", {
    headers: createAuthHeaders(token),
  });

export const updateUserProfileSection = (
  token: string,
  sectionName: string,
  data: Record<string, unknown>
) =>
  axiosInstance.patch(`/api/v1/users/me/profile/${sectionName}`, data, {
    headers: createAuthHeaders(token),
  });

export const requestProfileSectionSuggestions = (
  token: string,
  sectionName: string
) =>
  axiosInstance.post(
    `/api/v1/profile/${sectionName}/sync-suggestions`,
    {},
    { headers: createAuthHeaders(token) }
  );

// CVs
export const fetchCvs = (token: string, params?: Record<string, unknown>) =>
  axiosInstance.get("/api/v1/cvs", {
    params,
    headers: createAuthHeaders(token),
  });

export const fetchCvById = (token: string, cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}`, {
    headers: createAuthHeaders(token),
  });

export const finalizeCvPdf = (token: string, cvId: string) =>
  axiosInstance.post(
    `/api/v1/cvs/${cvId}/finalize-pdf`,
    {},
    { headers: createAuthHeaders(token) }
  );

export const getCvDownloadUrl = (token: string, cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}/download`, {
    headers: createAuthHeaders(token),
  });

export const updateCvMetadata = (
  token: string,
  cvId: string,
  data: Record<string, unknown>
) =>
  axiosInstance.patch(`/api/v1/cvs/${cvId}`, data, {
    headers: createAuthHeaders(token),
  });

export const deleteCv = (token: string, cvId: string) =>
  axiosInstance.delete(`/api/v1/cvs/${cvId}`, {
    headers: createAuthHeaders(token),
  });

// Templates
export const fetchTemplates = (token: string) =>
  axiosInstance.get("/api/v1/templates", { headers: createAuthHeaders(token) });

// Subscriptions
export const createCheckoutSession = (token: string, planId: string) =>
  axiosInstance.post(
    "/api/v1/subscriptions/create-checkout-session",
    { planId },
    { headers: createAuthHeaders(token) }
  );

export const getSubscriptionStatus = (token: string) =>
  axiosInstance.get("/api/v1/subscriptions/status", {
    headers: createAuthHeaders(token),
  });

// Agent Invocation
export const invokeAgent = (
  token: string, // Token is now the first argument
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

    return axiosInstance.post(endpoint, formData, {
      headers: createAuthHeadersWithFormData(token),
    });
  }
  return axiosInstance.post(endpoint, dataPayload, {
    headers: createAuthHeaders(token),
  });
};

// Test function for backend's /test/protected endpoint
export const fetchTestProtected = (token: string) =>
  axiosInstance.get("/api/test/protected", { headers: createAuthHeaders(token) });

// It's generally better to export individual functions rather than the instance,
// to ensure consistent usage with token handling.
// export default axiosInstance;
