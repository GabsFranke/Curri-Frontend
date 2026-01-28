import { axiosInstance } from "@/lib/api";
import { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";

/**
 * Centralized SWR fetcher function that integrates with the existing apiClient
 * Handles authentication, error handling, and data extraction consistently
 * 
 * Note: This fetcher expects a string URL. If you're using array keys with SWR,
 * you must provide a custom fetcher function.
 */
export const swrFetcher = async (url: string | unknown): Promise<unknown> => {
  // Guard against non-string URLs (e.g., array cache keys)
  if (typeof url !== 'string') {
    throw new Error(
      `swrFetcher expects a string URL, but received: ${typeof url}. ` +
      `If using array cache keys, provide a custom fetcher function.`
    );
  }
  
  try {
    const response = await axiosInstance.get(url);
    return response.data;
  } catch (error: unknown) {
    // Re-throw the error so SWR can handle it properly
    // The error is already processed by apiClient's response interceptor
    throw error;
  }
};

/**
 * SWR fetcher specifically for endpoints that return arrays
 * Ensures consistent handling of list endpoints
 */
export const swrArrayFetcher = async (url: string): Promise<unknown[]> => {
  const data = await swrFetcher(url);

  // Ensure we always return an array, even if the API returns null/undefined
  if (!Array.isArray(data)) {
    return [];
  }

  return data;
};

/**
 * SWR fetcher for conditional requests
 * Returns null if the condition is not met, preventing the request
 */
export const conditionalSwrFetcher = (condition: boolean) => {
  return condition ? swrFetcher : null;
};

/**
 * SWR fetcher specifically for chat sessions endpoint
 * Ensures consistent handling of session data
 */
export const fetcherChatSessions = async (url: string) => {
  return swrArrayFetcher(url);
};

/**
 * SWR fetcher specifically for chat messages endpoint
 * Ensures consistent handling of message data
 */
export const fetcherChatMessages = async (url: string) => {
  return swrArrayFetcher(url);
};

/**
 * SWR fetcher specifically for CVs endpoint
 * Ensures consistent handling of CV data
 * Handles paginated response structure from backend
 */
export const fetcherCvs = async (url: string): Promise<CvMetadata[]> => {
  const response = await swrFetcher(url);

  // Handle paginated response structure
  if (response && typeof response === "object" && "data" in response) {
    const paginatedResponse = response as { data: CvMetadata[] };
    return Array.isArray(paginatedResponse.data) ? paginatedResponse.data : [];
  }

  // Fallback for direct array response (backward compatibility)
  if (Array.isArray(response)) {
    return response as CvMetadata[];
  }

  return [];
};
