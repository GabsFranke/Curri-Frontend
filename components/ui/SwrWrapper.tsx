"use client";

import React from "react";
import { Box, Button } from "@mui/material";
import { ErrorMessage, ErrorAlert } from "./ErrorComponents";
import { ContentSkeleton, LoadingOverlay } from "./SkeletonLoaders";
import { SessionData } from "@auth0/nextjs-auth0/types";
import { CvMetadata } from "../features/cv-view/types/cv.types";
import { useTheme } from "@mui/material/styles";
import { responsive } from "@/styles/themeUtils";

/**
 * Higher-order component that provides consistent loading and error handling for SWR hooks
 * This component standardizes the loading and error states across the application
 */

export interface SwrWrapperProps {
  isLoading: boolean;
  error: Error | null;
  data?: unknown;
  onRetry?: () => void;
  children: React.ReactNode;

  // Customization options
  loadingComponent?: React.ReactNode;
  errorComponent?: React.ReactNode;
  emptyComponent?: React.ReactNode;

  // Loading options
  showLoadingOverlay?: boolean;
  loadingMessage?: string;
  minHeight?: number;

  // Error options
  errorVariant?: "inline" | "card" | "fullscreen" | "alert";
  errorTitle?: string;
  errorMessage?: string;
  showRetryButton?: boolean;

  // Empty state options
  showEmptyState?: boolean;
  emptyMessage?: string;

  // Conditional rendering
  renderWhen?: (data: unknown) => boolean;
}

export const SwrWrapper: React.FC<SwrWrapperProps> = ({
  isLoading,
  error,
  data,
  onRetry,
  children,

  // Customization
  loadingComponent,
  errorComponent,
  emptyComponent,

  // Loading options
  showLoadingOverlay = false,
  loadingMessage = "Loading...",
  minHeight = 200,

  // Error options
  errorVariant = "card",
  errorTitle,
  errorMessage,
  showRetryButton = true,

  // Empty state options
  showEmptyState = true,
  emptyMessage = "No data available",

  // Conditional rendering
  renderWhen,
}) => {
  const theme = useTheme();

  // Handle loading state
  if (isLoading) {
    if (loadingComponent) {
      return <>{loadingComponent}</>;
    }

    if (showLoadingOverlay) {
      return (
        <LoadingOverlay message={loadingMessage}>
          <Box sx={{ minHeight }} />
        </LoadingOverlay>
      );
    }

    return <ContentSkeleton lines={3} />;
  }

  // Handle error state
  if (error) {
    if (errorComponent) {
      return <>{errorComponent}</>;
    }

    if (errorVariant === "alert") {
      return (
        <ErrorAlert
          error={error}
          message={errorMessage}
          onRetry={showRetryButton ? onRetry : undefined}
        />
      );
    }

    return (
      <ErrorMessage
        error={error}
        title={errorTitle}
        message={errorMessage}
        variant={errorVariant}
        onRetry={showRetryButton ? onRetry : undefined}
      />
    );
  }

  // Handle empty state
  if (showEmptyState && (!data || (Array.isArray(data) && data.length === 0))) {
    if (emptyComponent) {
      return <>{emptyComponent}</>;
    }

    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight,
          p: responsive.padding,
          textAlign: "center",
          color: "text.secondary",
        }}
      >
        {emptyMessage}
      </Box>
    );
  }

  // Handle conditional rendering
  if (renderWhen && !renderWhen(data)) {
    return null;
  }

  // Render children with data
  return <>{children}</>;
};

/**
 * Specialized wrapper for session data
 */
export const SessionSwrWrapper: React.FC<{
  isLoading: boolean;
  error: Error | null;
  sessions: SessionData[];
  onRetry?: () => void;
  onCreateNew?: () => void;
  children: React.ReactNode;
}> = ({ isLoading, error, sessions, onRetry, onCreateNew, children }) => (
  <SwrWrapper
    isLoading={isLoading}
    error={error}
    data={sessions}
    onRetry={onRetry}
    errorTitle="Failed to load sessions"
    emptyMessage="No chat sessions found"
    errorComponent={
      error ? (
        <ErrorMessage
          error={error}
          title="Failed to load sessions"
          variant="card"
          onRetry={onRetry}
        >
          {onCreateNew && (
            <button onClick={onCreateNew}>Create New Session</button>
          )}
        </ErrorMessage>
      ) : undefined
    }
  >
    {children}
  </SwrWrapper>
);

/**
 * Specialized wrapper for CV data
 */
export const CvSwrWrapper: React.FC<{
  isLoading: boolean;
  error: Error | null;
  cvData: CvMetadata | null;
  onRetry?: () => void;
  onGoBack?: () => void;
  children: React.ReactNode;
}> = ({ isLoading, error, cvData, onRetry, onGoBack, children }) => (
  <SwrWrapper
    isLoading={isLoading}
    error={error}
    data={cvData}
    onRetry={onRetry}
    errorTitle="Failed to load CV"
    emptyMessage="CV not found"
    errorComponent={
      error ? (
        <ErrorMessage
          error={error}
          title="Failed to load CV"
          variant="card"
          onRetry={onRetry}
        >
          {onGoBack && <Button onClick={onGoBack}>Go Back</Button>}
        </ErrorMessage>
      ) : undefined
    }
  >
    {children}
  </SwrWrapper>
);

/**
 * Hook for consistent SWR state handling
 * Returns standardized loading, error, and data states
 */
export const useSwrState = <T,>(
  data: T | undefined,
  error: Error | null,
  isLoading: boolean,
  isValidating?: boolean
) => {
  return {
    data: data || null,
    error,
    isLoading,
    isValidating: isValidating || false,
    hasData: !!data,
    isEmpty: !data || (Array.isArray(data) && data.length === 0),
    isError: !!error,
    isSuccess: !error && !isLoading && !!data,
  };
};

/**
 * Utility function to determine if an error should show a retry button
 */
export const shouldShowRetry = (error: Error): boolean => {
  // Don't show retry for authentication errors
  if (error.message.includes("401") || error.message.includes("403")) {
    return false;
  }

  // Don't show retry for not found errors
  if (error.message.includes("404")) {
    return false;
  }

  // Show retry for network errors and server errors
  return true;
};

/**
 * Utility function to get user-friendly error messages
 */
export const getErrorMessage = (error: Error): string => {
  if (error.message.includes("401")) {
    return "Please sign in to access this resource.";
  }

  if (error.message.includes("403")) {
    return "You don't have permission to access this resource.";
  }

  if (error.message.includes("404")) {
    return "The requested resource was not found.";
  }

  if (error.message.includes("500")) {
    return "A server error occurred. Please try again later.";
  }

  if (error.message.includes("Network")) {
    return "Network error. Please check your connection.";
  }

  return error.message || "An unexpected error occurred.";
};
