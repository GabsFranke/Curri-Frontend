import axios, { AxiosError } from "axios";
import { getAccessToken } from "@auth0/nextjs-auth0";
import logger from "../logger";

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

// Token cache to avoid repeated calls to getAccessToken
let cachedToken: string | null = null;
let tokenExpiryTime: number = 0;
let tokenPromise: Promise<string | null> | null = null;

/**
 * Get access token with caching and request deduplication
 * - Caches tokens for 50 minutes (Auth0 tokens typically expire after 1 hour)
 * - Deduplicates concurrent requests by reusing the same promise
 */
async function getCachedAccessToken(): Promise<string | null> {
  const now = Date.now();
  
  // Return cached token if still valid (with 10 minute buffer before expiry)
  if (cachedToken && now < tokenExpiryTime) {
    return cachedToken;
  }
  
  // If there's already a request in flight, reuse it
  if (tokenPromise) {
    return tokenPromise;
  }
  
  // Create new request and cache the promise
  tokenPromise = (async () => {
    try {
      const tokenResponse = await getAccessToken();
      
      if (tokenResponse) {
        cachedToken = tokenResponse;
        // Cache for 50 minutes (tokens typically expire after 1 hour)
        tokenExpiryTime = now + (50 * 60 * 1000);
        return tokenResponse;
      }
      
      logger.warn("No access token found from getAccessToken");
      return null;
    } catch (error) {
      logger.error("Error fetching access token:", error);
      return null;
    } finally {
      // Clear the promise cache after request completes
      tokenPromise = null;
    }
  })();
  
  return tokenPromise;
}

/**
 * Clear the cached token (useful for logout or token refresh)
 */
export function clearTokenCache(): void {
  cachedToken = null;
  tokenExpiryTime = 0;
  tokenPromise = null;
}

// Public axios instance (no authentication)
export const publicAxiosInstance = axios.create({
  baseURL: NEXT_PUBLIC_API_URL,
});

// Add error interceptor to public instance
publicAxiosInstance.interceptors.response.use(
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
      const errorMessage = typeof message === 'string' ? message : String(message || 'Unknown error');
      logger.error("Request Setup Error:", errorMessage);
      return Promise.reject(
        new ApiError("Request Setup Error: " + errorMessage, 500)
      );
    }
  }
);

// Authenticated axios instance
export const axiosInstance = axios.create({
  baseURL: NEXT_PUBLIC_API_URL,
});

axiosInstance.interceptors.request.use(
  async (config) => {
    if (config.url?.includes("/oauth/token")) {
      return config;
    }
    try {
      if (!NEXT_PUBLIC_AUTH0_AUDIENCE) {
        logger.error(
          "CRITICAL: NEXT_PUBLIC_AUTH0_AUDIENCE is not set in environment variables for apiClient."
        );
      }
      const token = await getCachedAccessToken();

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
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

      // Clear token cache on 401 errors
      if (status === 401) {
        clearTokenCache();
      }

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
      const errorMessage = typeof message === 'string' ? message : String(message || 'Unknown error');
      logger.error("Request Setup Error:", errorMessage);
      return Promise.reject(
        new ApiError("Request Setup Error: " + errorMessage, 500)
      );
    }
  }
);

export const getAuthToken = async (): Promise<string | null> => {
  return getCachedAccessToken();
};
