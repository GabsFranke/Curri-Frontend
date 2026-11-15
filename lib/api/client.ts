import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { getAccessToken } from "@auth0/nextjs-auth0";
import logger from "../logger";
import { translatedApiError } from "./errorMessages";

interface ApiErrorData {
  /**
   * A text, or `{ message, code, params }` when the server names the error with a code (PHOTO_REQUIRED, TEMPLATE_RENDER_FAILED).
   * A validation error's inner `message` is a list of reasons; `joinReasons` turns it into one text.
   */
  message?: string | { message?: string; code?: string; params?: Record<string, unknown> };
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

/** The text of a server message: a list of validation reasons becomes one sentence list. */
export function joinReasons(message: unknown): string {
  if (Array.isArray(message)) return message.join(". ");
  return typeof message === "string" ? message : "";
}

/**
 * The text of a failed response: the message translated to the site language when the server sent a code
 * with one, else the server's message (also inside `{ message, code }`), else its error text, else `fallback`.
 */
function errorTextOf(errorData: ApiErrorData | undefined, fallback: string): string {
  const translated = translatedApiError(errorData);
  if (translated) return translated;
  const message = errorData?.message;
  // A list of reasons is an object too; only a `{ message, code }` body has an inner message
  const text =
    typeof message === "object" && message !== null && !Array.isArray(message) ? message.message : message;
  return joinReasons(text) || errorData?.error_description || errorData?.error || fallback;
}

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL;
const NEXT_PUBLIC_AUTH0_AUDIENCE = process.env.NEXT_PUBLIC_AUTH0_AUDIENCE;

// Token cache to avoid repeated calls to getAccessToken
let cachedToken: string | null = null;
let tokenExpiryTime: number = 0;
// The cached token's own exp, or its cache limit when the exp cannot be read
let tokenHardExpiry: number = 0;
let tokenPromise: Promise<string | null> | null = null;

// Stop using a token this long before its own exp
const TOKEN_EXPIRY_MARGIN_MS = 60 * 1000;
// Cache limit for a token whose exp cannot be read
const UNREADABLE_TOKEN_TTL_MS = 60 * 1000;
// Longest a token stays cached, so a logout or login in another tab shows up
const MAX_TOKEN_CACHE_MS = 10 * 60 * 1000;

/**
 * Read the exp claim (in ms) from a JWT payload, without verifying it.
 * Returns null when the token is not a JWT or has no numeric exp.
 */
function readTokenExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) {
    return null;
  }
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const { exp } = JSON.parse(atob(padded));
    return typeof exp === "number" && Number.isFinite(exp) ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Get access token with caching and request deduplication
 * - Caches a token until 60 s before its own exp, or for at most 60 s when
 *   its exp cannot be read, and never for more than 10 minutes. getAccessToken returns the session's current
 *   token, which may have been issued long before this call.
 * - Deduplicates concurrent requests by reusing the same promise
 */
async function getCachedAccessToken(): Promise<string | null> {
  const now = Date.now();

  // Return cached token if still valid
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
        const expiry = readTokenExpiry(tokenResponse);
        cachedToken = tokenResponse;
        tokenExpiryTime =
          expiry === null
            ? now + UNREADABLE_TOKEN_TTL_MS
            : Math.min(
                expiry - TOKEN_EXPIRY_MARGIN_MS,
                now + MAX_TOKEN_CACHE_MS
              );
        tokenHardExpiry = expiry ?? tokenExpiryTime;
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
 * Drop the cached token if it is the one the server rejected. A token that
 * another request has already replaced stays, so concurrent 401s share one
 * refresh.
 */
function invalidateToken(rejectedToken: string): void {
  if (cachedToken === rejectedToken) {
    cachedToken = null;
    tokenExpiryTime = 0;
    tokenHardExpiry = 0;
  }
}

/**
 * Clear the cached token (useful for logout or token refresh)
 */
export function clearTokenCache(): void {
  cachedToken = null;
  tokenExpiryTime = 0;
  tokenHardExpiry = 0;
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
      const errorMessage = errorTextOf(errorData, message);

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
type RetriableRequestConfig = InternalAxiosRequestConfig & {
  // Set once a request has been retried after a 401, so it never loops
  _authRetried?: boolean;
};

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
      // A keepalive request is sent as the page closes, and a request that
      // waits on a token refetch never goes out. It uses the cached token
      // while that token has not expired, even past its cache time.
      const token =
        config.fetchOptions?.keepalive && cachedToken && Date.now() < tokenHardExpiry
          ? cachedToken
          : await getCachedAccessToken();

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
      const errorMessage = errorTextOf(errorData, message);

      if (status === 401) {
        // Retry once with a fresh token when the request carried one: the
        // session's token may have expired since it was cached.
        const retryConfig = requestConfig as RetriableRequestConfig;
        const sentAuth = retryConfig.headers?.Authorization;
        if (
          !retryConfig._authRetried &&
          typeof sentAuth === "string" &&
          sentAuth.startsWith("Bearer ")
        ) {
          retryConfig._authRetried = true;
          invalidateToken(sentAuth.slice("Bearer ".length));
          return getCachedAccessToken().then((token) =>
            token
              ? axiosInstance(retryConfig)
              : Promise.reject(new ApiError(errorMessage, status, errorData))
          );
        }
        // Clear token cache on a 401 that is not retried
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
