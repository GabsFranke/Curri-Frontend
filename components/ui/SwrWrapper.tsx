"use client";

import React from "react";
import { Box, Button } from "@mui/material";
import { ErrorMessage, ErrorAlert } from "./ErrorComponents";
import { ContentSkeleton, LoadingOverlay } from "./SkeletonLoaders";
import { SessionData } from "@auth0/nextjs-auth0/types";
import { CvMetadata } from "../dashboard/cv-view/types/cv.types";
import { responsive } from "@/styles/themeUtils";
import { useTranslations } from "next-intl";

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
  loadingMessage,
  minHeight = 200,

  // Error options
  errorVariant = "card",
  errorTitle,
  errorMessage,
  showRetryButton = true,

  // Empty state options
  showEmptyState = true,
  emptyMessage,

  // Conditional rendering
  renderWhen,
}) => {
  const t = useTranslations("common");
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
        {emptyMessage ?? t("ui.swr.empty")}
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
}> = ({ isLoading, error, sessions, onRetry, onCreateNew, children }) => {
  const t = useTranslations("common");
  return (
    <SwrWrapper
      isLoading={isLoading}
      error={error}
      data={sessions}
      onRetry={onRetry}
      errorTitle={t("ui.errors.sessionsTitle")}
      emptyMessage={t("ui.swr.noSessions")}
      errorComponent={
        error ? (
          <ErrorMessage
            error={error}
            title={t("ui.errors.sessionsTitle")}
            variant="card"
            onRetry={onRetry}
          >
            {onCreateNew && (
              <button onClick={onCreateNew}>{t("ui.errors.createSession")}</button>
            )}
          </ErrorMessage>
        ) : undefined
      }
    >
      {children}
    </SwrWrapper>
  );
};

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
}> = ({ isLoading, error, cvData, onRetry, onGoBack, children }) => {
  const t = useTranslations("common");
  return (
    <SwrWrapper
      isLoading={isLoading}
      error={error}
      data={cvData}
      onRetry={onRetry}
      errorTitle={t("ui.errors.cvTitle")}
      emptyMessage={t("ui.swr.cvNotFound")}
      errorComponent={
        error ? (
          <ErrorMessage
            error={error}
            title={t("ui.errors.cvTitle")}
            variant="card"
            onRetry={onRetry}
          >
            {onGoBack && <Button onClick={onGoBack}>{t("ui.errors.goBack")}</Button>}
          </ErrorMessage>
        ) : undefined
      }
    >
      {children}
    </SwrWrapper>
  );
};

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
 * Utility function to get user-friendly error messages; `t` is the "common" translator
 */
export const getErrorMessage = (error: Error, t: ReturnType<typeof useTranslations<"common">>): string => {
  if (error.message.includes("401")) {
    return t("ui.swr.signIn");
  }

  if (error.message.includes("403")) {
    return t("ui.errors.deniedMessage");
  }

  if (error.message.includes("404")) {
    return t("ui.swr.notFound");
  }

  if (error.message.includes("500")) {
    return t("ui.swr.server");
  }

  if (error.message.includes("Network")) {
    return t("ui.swr.network");
  }

  return error.message || t("ui.swr.unexpected");
};
