"use client";

import React from "react";
import {
  Box,
  Alert,
  Button,
  Typography,
  Card,
  CardContent,
  Stack,
  IconButton,
} from "@mui/material";
import {
  ErrorOutlined as ErrorIcon,
  Refresh as RefreshIcon,
  Warning as WarningIcon,
  Info as InfoIcon,
} from "@mui/icons-material";
import { responsive } from "@/styles/themeUtils";

/**
 * Reusable error handling components for consistent error states across the application
 * These components provide user-friendly error messages and recovery options
 */

export interface ErrorComponentProps {
  error?: Error | string | null;
  onRetry?: () => void;
  title?: string;
  message?: string;
  variant?: "inline" | "card" | "fullscreen";
  severity?: "error" | "warning" | "info";
  showRetry?: boolean;
  children?: React.ReactNode;
}

// Basic error message component
export const ErrorMessage: React.FC<ErrorComponentProps> = ({
  error,
  onRetry,
  title = "Something went wrong",
  message,
  variant = "inline",
  severity = "error",
  showRetry = true,
  children,
}) => {
  const errorMessage =
    message ||
    (error instanceof Error ? error.message : String(error)) ||
    "An unexpected error occurred";

  const getIcon = () => {
    switch (severity) {
      case "warning":
        return <WarningIcon />;
      case "info":
        return <InfoIcon />;
      default:
        return <ErrorIcon />;
    }
  };

  const content = (
    <Stack
      spacing={2}
      sx={{
        alignItems: "center",
        textAlign: "center"
      }}>
      {getIcon()}
      <Box>
        <Typography variant="h6" gutterBottom>
          {title}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {errorMessage}
        </Typography>
      </Box>
      {showRetry && onRetry && (
        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={onRetry}
          size="small"
        >
          Try Again
        </Button>
      )}
      {children}
    </Stack>
  );

  if (variant === "card") {
    return (
      <Card variant="outlined" sx={(theme) => ({ borderRadius: `${theme.tokens.radius.lg}px` })}>
        <CardContent>{content}</CardContent>
      </Card>
    );
  }

  if (variant === "fullscreen") {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "50vh",
          p: responsive.padding,
        }}
      >
        {content}
      </Box>
    );
  }

  return <Box sx={{ p: responsive.padding }}>{content}</Box>;
};

// Inline error alert component
export const ErrorAlert: React.FC<
  ErrorComponentProps & {
    onClose?: () => void;
    closable?: boolean;
  }
> = ({
  error,
  onRetry,
  message,
  severity = "error",
  showRetry = true,
  onClose,
  closable = false,
  children,
}) => {
  const errorMessage =
    message ||
    (error instanceof Error ? error.message : String(error)) ||
    "An error occurred";

  return (
    <Alert
      severity={severity}
      onClose={closable ? onClose : undefined}
      action={
        showRetry && onRetry ? (
          <IconButton
            color="inherit"
            size="small"
            onClick={onRetry}
            aria-label="retry"
          >
            <RefreshIcon fontSize="small" />
          </IconButton>
        ) : undefined
      }
    >
      {errorMessage}
      {children}
    </Alert>
  );
};

// Session-specific error component
export const SessionErrorMessage: React.FC<{
  error: Error | string;
  onRetry?: () => void;
  onCreateNew?: () => void;
}> = ({ error, onRetry, onCreateNew }) => {
  return (
    <ErrorMessage
      error={error}
      title="Failed to load sessions"
      variant="card"
      onRetry={onRetry}
    >
      {onCreateNew && (
        <Button
          variant="contained"
          onClick={onCreateNew}
          size="small"
          sx={{ mt: 1 }}
        >
          Create New Session
        </Button>
      )}
    </ErrorMessage>
  );
};

// CV-specific error component
export const CvErrorMessage: React.FC<{
  error: Error | string;
  onRetry?: () => void;
  onGoBack?: () => void;
}> = ({ error, onRetry, onGoBack }) => {
  return (
    <ErrorMessage
      error={error}
      title="Failed to load CV"
      variant="card"
      onRetry={onRetry}
    >
      {onGoBack && (
        <Button
          variant="outlined"
          onClick={onGoBack}
          size="small"
          sx={{ mt: 1 }}
        >
          Go Back
        </Button>
      )}
    </ErrorMessage>
  );
};

// Network error component
export const NetworkErrorMessage: React.FC<{
  onRetry?: () => void;
}> = ({ onRetry }) => (
  <ErrorMessage
    title="Connection Problem"
    message="Please check your internet connection and try again."
    severity="warning"
    onRetry={onRetry}
  />
);

// Permission error component
export const PermissionErrorMessage: React.FC<{
  onLogin?: () => void;
}> = ({ onLogin }) => {
  return (
    <ErrorMessage
      title="Access Denied"
      message="You don't have permission to access this resource."
      severity="warning"
      showRetry={false}
    >
      {onLogin && (
        <Button
          variant="contained"
          onClick={onLogin}
          size="small"
          sx={{ mt: 1 }}
        >
          Sign In
        </Button>
      )}
    </ErrorMessage>
  );
};

// Not found error component
export const NotFoundErrorMessage: React.FC<{
  resource?: string;
  onGoHome?: () => void;
}> = ({ resource = "resource", onGoHome }) => {
  return (
    <ErrorMessage
      title="Not Found"
      message={`The ${resource} you're looking for doesn't exist or has been removed.`}
      severity="info"
      showRetry={false}
    >
      {onGoHome && (
        <Button
          variant="contained"
          onClick={onGoHome}
          size="small"
          sx={{ mt: 1 }}
        >
          Go Home
        </Button>
      )}
    </ErrorMessage>
  );
};

// Generic error boundary fallback
export const ErrorBoundaryFallback: React.FC<{
  error: Error;
  resetError: () => void;
}> = ({ error, resetError }) => {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        p: responsive.padding,
      }}
    >
      <Card variant="outlined" sx={(theme) => ({ maxWidth: 500, borderRadius: `${theme.tokens.radius.lg}px` })}>
        <CardContent>
          <Stack
            spacing={2}
            sx={{
              alignItems: "center",
              textAlign: "center"
            }}>
            <ErrorIcon color="error" fontSize="large" />
            <Typography variant="h5" gutterBottom>
              Application Error
            </Typography>
            <Typography variant="body1" sx={{ color: "text.secondary" }}>
              Something went wrong in the application. Please try refreshing the
              page.
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                fontFamily: "monospace",
                mt: 2
              }}>
              {error.message}
            </Typography>
            <Stack direction="row" spacing={2}>
              <Button
                variant="contained"
                onClick={resetError}
                startIcon={<RefreshIcon />}
              >
                Try Again
              </Button>
              <Button
                variant="outlined"
                onClick={() => window.location.reload()}
              >
                Refresh Page
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};

// Loading error component (for when loading takes too long)
export const LoadingTimeoutError: React.FC<{
  onRetry?: () => void;
  timeout?: number;
}> = ({ onRetry, timeout = 30 }) => (
  <ErrorMessage
    title="Loading Timeout"
    message={`The request is taking longer than expected (${timeout}s). Please try again.`}
    severity="warning"
    onRetry={onRetry}
  />
);
