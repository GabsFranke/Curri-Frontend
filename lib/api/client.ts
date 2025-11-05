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

// Public axios instance (no authentication)
export const publicAxiosInstance = axios.create({
  baseURL: NEXT_PUBLIC_API_URL,
});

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
