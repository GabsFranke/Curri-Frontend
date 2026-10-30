import React from 'react';
import { Button, Box } from '@mui/material';
import JobsDialog from '@/components/jobs/JobsDialog';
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

// Progress indicator configuration - always show 4 steps
const STEPS: TutorialStep[] = ['welcome', 'credits', 'profile', 'tour'];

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
  const currentStepIndex = STEPS.indexOf(step);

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
    <JobsDialog
      open={isOpen}
      onClose={onClose}
      title="Welcome to Curri"
      subtitle={
        currentStepIndex >= 0 ? (
          <Box
            component="span"
            sx={(theme) => ({ typography: 'caption', fontFamily: theme.tokens.font.mono })}
          >
            {`Step ${currentStepIndex + 1} of ${STEPS.length}`}
          </Box>
        ) : undefined
      }
      actions={
        <>
          {showBackButton && onBack && <Button onClick={onBack} color="inherit">
              Back
            </Button>}
          <Button onClick={onSkip} color="inherit">
            Skip Tutorial
          </Button>
          <Button onClick={onNext} variant="contained" disabled={isLoading}>
            {getButtonText()}
          </Button>
        </>
      }
    >
      {children}
    </JobsDialog>
  );
};

export default TutorialModal;
