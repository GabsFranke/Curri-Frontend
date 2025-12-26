'use client';

import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Stack,
  Box,
  IconButton,
} from '@mui/material';
import {
  ErrorOutline as ErrorIcon,
  Close as CloseIcon,
  Refresh as RefreshIcon,
  SkipNext as SkipIcon,
  Support as SupportIcon,
} from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import { TutorialError } from '@/types/tutorial.types';
import { stylePatterns } from '@/styles/themeUtils';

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
  const theme = useTheme();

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
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          ...stylePatterns.card(theme),
          borderRadius: 2,
        },
      }}
    >
      <DialogTitle>
        <Stack direction="row" alignItems="center" spacing={2}>
          <ErrorIcon color="error" sx={{ fontSize: 32 }} />
          <Typography variant="h6" component="div" sx={{ flex: 1 }}>
            {getErrorTitle()}
          </Typography>
          <IconButton
            aria-label="close"
            onClick={onClose}
            size="small"
            sx={{
              color: theme.palette.text.secondary,
            }}
          >
            <CloseIcon />
          </IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent>
        <Typography variant="body1" color="text.primary" sx={{ mb: 2 }}>
          {error.message}
        </Typography>

        {!error.retryable && (
          <Box
            sx={{
              p: 2,
              bgcolor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50',
              borderRadius: 1,
              border: `1px solid ${theme.palette.divider}`,
            }}
          >
            <Typography variant="body2" color="text.secondary">
              Don&apos;t worry! You can continue with the tutorial, and we&apos;ll help you
              resolve this later.
            </Typography>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Stack direction="row" spacing={1} sx={{ width: '100%' }}>
          {/* Contact Support - Always available */}
          <Button
            onClick={handleContactSupport}
            startIcon={<SupportIcon />}
            variant="outlined"
            size="medium"
            sx={{
              ...stylePatterns.card(theme),
            }}
          >
            Contact Support
          </Button>

          <Box sx={{ flex: 1 }} />

          {/* Retry - Only for retryable errors */}
          {error.retryable && onRetry && (
            <Button
              onClick={handleRetry}
              startIcon={<RefreshIcon />}
              variant="outlined"
              size="medium"
              sx={{
                ...stylePatterns.card(theme),
              }}
            >
              Retry
            </Button>
          )}

          {/* Skip - Available for all errors */}
          {onSkip && (
            <Button
              onClick={handleSkip}
              startIcon={<SkipIcon />}
              variant="contained"
              size="medium"
              sx={{
                ...stylePatterns.card(theme),
              }}
            >
              {error.retryable ? 'Skip This Step' : 'Continue'}
            </Button>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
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
