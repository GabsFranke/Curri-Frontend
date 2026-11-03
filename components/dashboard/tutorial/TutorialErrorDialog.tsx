'use client';

import React from 'react';
import { Button, Typography } from '@mui/material';
import JobsDialog from '@/components/jobs/JobsDialog';
import { TutorialError } from '@/types/tutorial.types';

export interface TutorialErrorDialogProps {
  open: boolean;
  error: TutorialError | null;
  onClose: () => void;
  onRetry?: () => void;
  onSkip?: () => void;
  onContactSupport?: () => void;
}

/**
 * Error dialog component for tutorial system
 * Displays user-friendly error messages with retry, skip, and contact support options
 * 
 * **Validates: Requirements 10.1, 10.5**
 */
export const TutorialErrorDialog: React.FC<TutorialErrorDialogProps> = ({
  open,
  error,
  onClose,
  onRetry,
  onSkip,
  onContactSupport,
}) => {
  if (!error) return null;

  const handleRetry = () => {
    onClose();
    onRetry?.();
  };

  const handleSkip = () => {
    onClose();
    onSkip?.();
  };

  const handleContactSupport = () => {
    onClose();
    onContactSupport?.();
  };

  const getErrorTitle = () => {
    switch (error.type) {
      case 'upload_failed':
        return 'Upload Failed';
      case 'import_failed':
        return 'Import Failed';
      case 'navigation_failed':
        return 'Navigation Error';
      case 'api_error':
        return 'Connection Issue';
      default:
        return 'Something Went Wrong';
    }
  };

  return (
    <JobsDialog
      open={open}
      onClose={onClose}
      fullScreen={false}
      title={getErrorTitle()}
      subtitle={error.message}
      actions={
        <>
          {/* Contact Support - Always available */}
          <Button onClick={handleContactSupport} color="inherit">
            Contact Support
          </Button>

          {/* Retry - Only for retryable errors */}
          {error.retryable && onRetry && (
            <Button onClick={handleRetry} color="inherit">
              Retry
            </Button>
          )}

          {/* Skip - Available for all errors */}
          {onSkip && (
            <Button onClick={handleSkip} variant="contained">
              {error.retryable ? 'Skip This Step' : 'Continue'}
            </Button>
          )}
        </>
      }
    >
      {!error.retryable && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Don&apos;t worry! You can continue with the tutorial, and we&apos;ll help you
          resolve this later.
        </Typography>
      )}
    </JobsDialog>
  );
};

export default TutorialErrorDialog;

/**
 * Hook to manage tutorial error dialog state
 */
export function useTutorialErrorDialog() {
  const [error, setError] = React.useState<TutorialError | null>(null);
  const [isOpen, setIsOpen] = React.useState(false);

  const showError = React.useCallback((err: TutorialError) => {
    setError(err);
    setIsOpen(true);
  }, []);

  const hideError = React.useCallback(() => {
    setIsOpen(false);
  }, []);

  const clearError = React.useCallback(() => {
    setError(null);
    setIsOpen(false);
  }, []);

  return {
    error,
    isOpen,
    showError,
    hideError,
    clearError,
  };
}
