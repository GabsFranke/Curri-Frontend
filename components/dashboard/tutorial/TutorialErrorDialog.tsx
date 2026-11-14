'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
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
  const t = useTranslations('app.tutorial.errorDialog');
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
        return t('titles.uploadFailed');
      case 'import_failed':
        return t('titles.importFailed');
      case 'navigation_failed':
        return t('titles.navigationFailed');
      case 'api_error':
        return t('titles.apiError');
      default:
        return t('titles.default');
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
            {t('contactSupport')}
          </Button>

          {/* Retry - Only for retryable errors */}
          {error.retryable && onRetry && (
            <Button onClick={handleRetry} color="inherit">
              {t('retry')}
            </Button>
          )}

          {/* Skip - Available for all errors */}
          {onSkip && (
            <Button onClick={handleSkip} variant="contained">
              {error.retryable ? t('skipStep') : t('continue')}
            </Button>
          )}
        </>
      }
    >
      {!error.retryable && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t('reassure')}
        </Typography>
      )}
    </JobsDialog>
  );
};

export default TutorialErrorDialog;
