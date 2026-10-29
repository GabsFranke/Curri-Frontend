import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  IconButton,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import { TutorialStep } from '@/types/tutorial.types';

interface TutorialModalProps {
  step: TutorialStep;
  isOpen: boolean;
  onClose: () => void;
  onSkip: () => void;
  onNext: () => void;
  onBack?: () => void;
  showBackButton?: boolean;
  children?: React.ReactNode;
  isLoading?: boolean;
}

const TutorialModal: React.FC<TutorialModalProps> = ({
  step,
  isOpen,
  onClose,
  onSkip,
  onNext,
  onBack,
  showBackButton = false,
  children,
  isLoading = false,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  // Progress indicator configuration - always show 4 steps
  const getRelevantSteps = (): TutorialStep[] => {
    return ['welcome', 'credits', 'profile', 'tour'];
  };

  const steps = getRelevantSteps();
  const currentStepIndex = steps.indexOf(step);
  const totalSteps = steps.length;

  // Determine button text based on step
  const getButtonText = () => {
    if (step === 'welcome') return 'Get Started';
    if (step === 'credits') return 'Continue';
    if (step === 'profile') return 'Continue';
    if (step === 'tour') return 'Start Tour';
    return 'Next';
  };

  // Don't show modal for complete or skipped states
  if (step === 'complete' || step === 'skipped') {
    return null;
  }

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      fullScreen={isMobile}
      PaperProps={{
        sx: {
          borderRadius: isMobile ? 0 : 2,
          maxWidth: isMobile ? '100%' : 600,
          m: isMobile ? 0 : 2,
          // Full-screen layout on mobile
          height: isMobile ? '100%' : 'auto',
          display: 'flex',
          flexDirection: 'column',
        },
      }}
      sx={{
        '& .MuiBackdrop-root': {
          backdropFilter: isMobile ? 'none' : 'blur(4px)',
          backgroundColor: isMobile
            ? theme.palette.background.default
            : alpha(theme.palette.common.black, 0.5),
        },
      }}
    >
      {/* Header with close button */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          p: isMobile ? 2 : 3,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          Welcome to Curri
        </Typography>
        <IconButton
          onClick={onClose}
          size="small"
          sx={{
            // Touch-friendly sizing on mobile
            width: isMobile ? 44 : 36,
            height: isMobile ? 44 : 36,
          }}
        >
          <CloseIcon />
        </IconButton>
      </Box>

      {/* Progress indicator */}
      {currentStepIndex >= 0 && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 1,
            py: isMobile ? 2 : 2.5,
            px: isMobile ? 2 : 3,
          }}
        >
          {steps.map((_, index) => (
            <Box
              key={index}
              sx={{
                width: isMobile ? 8 : 10,
                height: isMobile ? 8 : 10,
                borderRadius: '50%',
                backgroundColor:
                  index === currentStepIndex
                    ? theme.palette.primary.main
                    : index < currentStepIndex
                    ? theme.palette.success.main
                    : theme.palette.grey[300],
                transition: 'all 0.3s ease-in-out',
                // Touch-friendly spacing on mobile
                mx: isMobile ? 0.5 : 0.75,
              }}
            />
          ))}
          <Typography
            variant="caption"
            sx={{
              ml: 1,
              color: theme.palette.text.secondary,
              fontSize: isMobile ? '0.75rem' : '0.8rem',
            }}
          >
            {currentStepIndex + 1} of {totalSteps}
          </Typography>
        </Box>
      )}

      {/* Content area */}
      <DialogContent
        sx={{
          flex: 1,
          px: isMobile ? 2 : 3,
          py: isMobile ? 2 : 3,
          // Touch-friendly spacing
          '& > *:not(:last-child)': {
            mb: isMobile ? 2 : 2.5,
          },
        }}
      >
        {children}
      </DialogContent>

      {/* Actions */}
      <DialogActions
        sx={{
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? 1.5 : 1,
          p: isMobile ? 2 : 3,
          borderTop: `1px solid ${theme.palette.divider}`,
          justifyContent: 'space-between',
          // Responsive button layouts
          '& > button': {
            width: isMobile ? '100%' : 'auto',
            minWidth: isMobile ? 'auto' : 100,
            // Touch-friendly button height
            minHeight: isMobile ? 48 : 36,
          },
        }}
      >
        {/* Left side - Back button and/or Skip */}
        <Box sx={{ 
          display: 'flex', 
          gap: 1, 
          order: isMobile ? 2 : 1,
          width: isMobile ? '100%' : 'auto',
          flexDirection: isMobile ? 'column-reverse' : 'row',
        }}>
          {showBackButton && onBack && (
            <Button
              onClick={onBack}
              variant="outlined"
              color="primary"
              sx={{
                minWidth: isMobile ? '100%' : 'auto',
              }}
            >
              ← Back
            </Button>
          )}
          <Button
            onClick={onSkip}
            variant="text"
            color="inherit"
          >
            Skip Tutorial
          </Button>
        </Box>

        {/* Right side - Primary action button */}
        <Button
          onClick={onNext}
          variant="contained"
          color="primary"
          disabled={isLoading}
          sx={{
            order: isMobile ? 1 : 2,
          }}
        >
          {getButtonText()}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TutorialModal;
