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
import { useTranslations } from "next-intl";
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
  title,
  message,
  variant = "inline",
  severity = "error",
  showRetry = true,
  children,
}) => {
  const t = useTranslations("common");
  const errorMessage =
    message ||
    (error instanceof Error ? error.message : String(error)) ||
    t("ui.errors.unexpected");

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
          {title ?? t("ui.errors.somethingWrong")}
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
          {t("ui.errors.tryAgain")}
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
  const t = useTranslations("common");
  const errorMessage =
    message ||
    (error instanceof Error ? error.message : String(error)) ||
    t("ui.errors.generic");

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
            aria-label={t("ui.errors.retry")}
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
  const t = useTranslations("common");
  return (
    <ErrorMessage
      error={error}
      title={t("ui.errors.sessionsTitle")}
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
          {t("ui.errors.createSession")}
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
  const t = useTranslations("common");
  return (
    <ErrorMessage
      error={error}
      title={t("ui.errors.cvTitle")}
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
          {t("ui.errors.goBack")}
        </Button>
      )}
    </ErrorMessage>
  );
};

// Network error component
export const NetworkErrorMessage: React.FC<{
  onRetry?: () => void;
}> = ({ onRetry }) => {
  const t = useTranslations("common");
  return (
    <ErrorMessage
      title={t("ui.errors.networkTitle")}
      message={t("ui.errors.networkMessage")}
      severity="warning"
      onRetry={onRetry}
    />
  );
};

// Permission error component
export const PermissionErrorMessage: React.FC<{
  onLogin?: () => void;
}> = ({ onLogin }) => {
  const t = useTranslations("common");
  return (
    <ErrorMessage
      title={t("ui.errors.deniedTitle")}
      message={t("ui.errors.deniedMessage")}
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
          {t("ui.errors.signIn")}
        </Button>
      )}
    </ErrorMessage>
  );
};

// Not found error component
export const NotFoundErrorMessage: React.FC<{
  resource?: string;
  onGoHome?: () => void;
}> = ({ resource, onGoHome }) => {
  const t = useTranslations("common");
  return (
    <ErrorMessage
      title={t("ui.errors.notFoundTitle")}
      message={t("ui.errors.notFoundMessage", { resource: resource ?? t("ui.errors.resource") })}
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
          {t("ui.errors.goHome")}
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
  const t = useTranslations("common");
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
              {t("ui.errors.appTitle")}
            </Typography>
            <Typography variant="body1" sx={{ color: "text.secondary" }}>
              {t("ui.errors.appMessage")}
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
                {t("ui.errors.tryAgain")}
              </Button>
              <Button
                variant="outlined"
                onClick={() => window.location.reload()}
              >
                {t("ui.errors.refresh")}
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
}> = ({ onRetry, timeout = 30 }) => {
  const t = useTranslations("common");
  return (
    <ErrorMessage
      title={t("ui.errors.timeoutTitle")}
      message={t("ui.errors.timeoutMessage", { seconds: timeout })}
      severity="warning"
      onRetry={onRetry}
    />
  );
};
