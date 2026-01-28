"use client";

import { SWRConfig } from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { ApiError } from "@/lib/apiClient";
import logger from "@/lib/logger";

/**
 * Get user-friendly error message based on status code
 */
const getErrorMessage = (
  statusCode?: number,
  originalMessage?: string
): string => {
  switch (statusCode) {
    case 400:
      return "Invalid request. Please check your input.";
    case 404:
      return "The requested resource was not found.";
    case 429:
      return "Too many requests. Please wait a moment and try again.";
    case 500:
      return "Server error. Please try again later.";
    case 502:
    case 503:
    case 504:
      return "Service temporarily unavailable. Please try again later.";
    default:
      return originalMessage || "An error occurred while fetching data.";
  }
};

interface SwrProviderProps {
  children: React.ReactNode;
}

/**
 * SWR Provider component that configures global SWR settings
 * Handles error handling, caching, and revalidation strategies
 */
export default function SwrProvider({ children }: SwrProviderProps) {

  return (
    <SWRConfig
      value={{
        // Default fetcher function - only for string URLs
        // Custom hooks with array keys must provide their own fetcher
        fetcher: (key) => {
          // Only use global fetcher for string keys (URLs)
          if (typeof key === 'string') {
            return swrFetcher(key);
          }
          // For non-string keys (e.g., arrays), throw error
          // This ensures hooks with array keys provide custom fetchers
          throw new Error(
            `Global SWR fetcher received non-string key: ${JSON.stringify(key)}. ` +
            `Hooks using array keys must provide a custom fetcher function.`
          );
        },

        // Revalidation settings
        revalidateOnFocus: true,
        revalidateOnReconnect: true,
        revalidateIfStale: true,

        // Cache settings
        dedupingInterval: 2000, // Dedupe requests within 2 seconds
        focusThrottleInterval: 5000, // Throttle revalidation on focus

        // Error retry settings
        errorRetryCount: 3,
        errorRetryInterval: 5000, // 5 seconds

        // Global error handler
        onError: (error, key) => {
          logger.error(`[SWR Global Error] Error for key: ${key}`, error);

          // Handle different types of errors
          if (error instanceof ApiError) {
            // Don't show snackbar for 401/403 errors as they're handled by auth
            if (error.statusCode !== 401 && error.statusCode !== 403) {
              const message = getErrorMessage(error.statusCode, error.message);
              logger.debug(message);
            }
          } else {
            // Handle network or other errors
            const message =
              error.message?.includes("fetch") ||
              error.message?.includes("network")
                ? "Network error. Please check your connection."
                : "An unexpected error occurred while loading data.";
            logger.debug(message);
          }
        },

        // Global success handler for debugging
        onSuccess: (data, key) => {
          logger.debug(`[SWR Global Success] Data loaded for key: ${key}`, {
            dataType: typeof data,
            isArray: Array.isArray(data),
            hasData: !!data,
          });
        },

        // Loading timeout
        loadingTimeout: 30000, // 30 seconds

        // Keep previous data while revalidating
        keepPreviousData: true,
      }}
    >
      {children}
    </SWRConfig>
  );
}
