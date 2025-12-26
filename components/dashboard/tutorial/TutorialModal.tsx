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
import CloseIcon from '@mui/icons-material/Close';
import { TutorialStep } from '@/types/tutorial.types';

interface TutorialModalProps {
  step: TutorialStep;
  isOpen: boolean;
  onClose: () => void;
  onSkip: () => void;
  onNext: () => void;
  userData?: {
    hasCredits: boolean;
    hasProfile: boolean;
    creditBalance: number;
  };
  children?: React.ReactNode;
}

const TutorialModal: React.FC<TutorialModalProps> = ({
  step,
  isOpen,
  onClose,
  onSkip,
  onNext,
  userData,
  children,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  // Progress indicator configuration - only show steps relevant to user's state
  const getRelevantSteps = (): TutorialStep[] => {
    const baseSteps: TutorialStep[] = ['welcome'];
    
    console.log('[TutorialModal] getRelevantSteps - userData:', userData);
    
    if (!userData?.hasCredits) {
      console.log('[TutorialModal] Adding needs_credits step');
      baseSteps.push('needs_credits');
    }
    
    if (!userData?.hasProfile) {
      console.log('[TutorialModal] Adding needs_import step');
      baseSteps.push('needs_import');
    }
    
    // Always include the tour prompt as the final step
    baseSteps.push('ready_for_tour');
    
    console.log('[TutorialModal] Final steps:', baseSteps);
    
    return baseSteps;
  };

  const steps = getRelevantSteps();
  const currentStepIndex = steps.indexOf(step);
  const totalSteps = steps.length;

  // Determine button text based on step and user state
  const getButtonText = () => {
    if (step === 'welcome') return 'Get Started';
    if (step === 'needs_credits') {
      return userData?.hasCredits ? 'Continue' : 'Get Credits';
    }
    if (step === 'needs_import') return 'Import Later';
    if (step === 'ready_for_tour') return 'Start Tour';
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
            : 'rgba(0, 0, 0, 0.5)',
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
          // Responsive button layouts
          '& > button': {
            width: isMobile ? '100%' : 'auto',
            minWidth: isMobile ? 'auto' : 100,
            // Touch-friendly button height
            minHeight: isMobile ? 48 : 36,
            order: isMobile ? 'unset' : 'initial',
          },
        }}
      >
        {/* Skip button - always available except on complete/skipped */}
        <Button
          onClick={onSkip}
          variant="text"
          color="inherit"
          sx={{
            order: isMobile ? 2 : 1,
          }}
        >
          Skip Tutorial
        </Button>

        {/* Primary action button */}
        <Button
          onClick={onNext}
          variant="contained"
          color="primary"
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
