import React, { useMemo } from 'react';
import { TourProvider, useTour } from '@reactour/tour';
import { useTheme, useMediaQuery, Button, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import type { StepType } from '@reactour/tour';
import { CHAT_TOGGLE_ID } from '@/components/dashboard/shell/DashboardTopBar';
import { useUiStore } from '@/store/uiStore';

interface TourWrapperProps {
  tour: 'onboarding' | null;
  isActive: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

const TourContent: React.FC<Omit<TourWrapperProps, 'tour'>> = ({
  isActive,
}) => {
  const { setIsOpen } = useTour();

  React.useEffect(() => {
    setIsOpen(isActive);
  }, [isActive, setIsOpen]);



  return null;
};

const TourWrapper: React.FC<TourWrapperProps> = ({
  tour,
  isActive,
  onComplete,
  onSkip,
}) => {
  const theme = useTheme();
  // The shell's phone layout (md): a bottom nav, and the chat as a full-screen sheet.
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  // Unified onboarding tour - seamless flow through the entire dashboard
  const onboardingSteps: StepType[] = useMemo(
    () => [
      {
        selector: isMobile ? '.mobile-bottom-nav' : '.dashboard-sidebar',
        content: 'Welcome! This is your navigation. Use it to switch between different sections of your dashboard.',
        // Use custom function to force top-right positioning
        position: isMobile 
          ? 'top' 
          : ((positionProps: { top: number; right: number; bottom: number; left: number; width: number; height: number }) => {
              // Position to the right of sidebar, aligned to top
              return [positionProps.right, positionProps.top  + 40] as [number, number];
            }) as ((positionProps: { top: number; right: number; bottom: number; left: number; width: number; height: number }) => [number, number]),
      },
      isMobile
        ? {
            // The chat is a full-screen sheet here: point at the button that opens it instead.
            selector: `#${CHAT_TOGGLE_ID}`,
            content: 'Your AI assistant is here to help. The Chat button opens it: ask questions, get suggestions, or request improvements to your profile and CVs.',
            position: 'bottom',
          }
        : {
            selector: '.chat-panel',
            content: 'Your AI assistant is here to help. Ask questions, get suggestions, or request improvements to your profile and CVs.',
            position: 'left',
            // The panel is closed (0px wide) until this step opens it and its width animates open.
            // The tour re-measures the panel on every size change, so the step settles on its final width.
            action: () => useUiStore.getState().setChatDrawerOpen(true),
            resizeObservables: ['.chat-panel'],
          },
      {
        selector: '.main-content-area',
        content: 'This is your main workspace where you\'ll manage your profile, customize CVs, and preview templates.',
        position: 'center',
      },
    ],
    [isMobile]
  );

  const steps = onboardingSteps;

  if (!isActive || !tour) {
    return null;
  }

  return (
    <TourProvider
      steps={steps}
      styles={{
        popover: (base) => ({
          ...base,
          ...theme.typography.body2,
          backgroundColor: theme.palette.background.paper,
          backgroundImage: 'none',
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: theme.tokens.radius.lg,
          boxShadow: theme.tokens.shadow.md,
          padding: theme.spacing(2.5),
          paddingRight: theme.spacing(6), // Room for the close button
          maxWidth: isMobile ? '90vw' : 400,
          color: theme.palette.text.primary,
          zIndex: theme.zIndex.modal + 1,
        }),
        maskArea: (base) => ({
          ...base,
          rx: theme.tokens.radius.lg,
        }),
        maskWrapper: (base) => ({
          ...base,
          zIndex: theme.zIndex.modal,
        }),
        badge: (base) => ({
          ...base,
          backgroundColor: theme.palette.primary.main,
          color: theme.palette.primary.contrastText,
          fontFamily: theme.tokens.font.mono,
          boxShadow: 'none',
        }),
        controls: (base) => ({
          ...base,
          marginTop: theme.spacing(2),
        }),
        close: (base) => ({
          ...base,
          display: 'none', // Hide default close button, we'll use custom component
        }),
        dot: (base, state) => ({
          ...base,
          backgroundColor: state?.current
            ? theme.palette.primary.main
            : theme.palette.action.disabled,
        }),
      }}
      padding={{
        mask: isMobile ? 12 : 8,
        popover: isMobile ? 12 : 8,
      }}
      scrollSmooth
      showBadge
      showCloseButton
      showNavigation
      showDots
      disableInteraction
      components={{
        Close: ({ onClick }) => (
          <IconButton
            onClick={onClick}
            size={isMobile ? 'medium' : 'small'}
            aria-label="Close tour"
            sx={{
              position: 'absolute',
              top: 8,
              right: 8,
              color: 'text.secondary',
              '&:hover': {
                backgroundColor: 'action.hover',
                color: 'text.primary',
              },
            }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        ),
      }}
      onClickMask={({ setIsOpen }) => {
        setIsOpen(false);
        onSkip();
      }}
      onClickClose={({ setIsOpen }) => {
        setIsOpen(false);
        onSkip();
      }}
      afterOpen={(target) => {
        if (target) {
          // Ensure the target is in view with some padding
          setTimeout(() => {
            target.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center',
              inline: 'nearest'
            });
          }, 100);
        }
      }}
      prevButton={({ currentStep, setCurrentStep }) => {
        const isFirstStep = currentStep === 0;
        if (isFirstStep) return null;
        
        return (
          <Button
            onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
            color="inherit"
          >
            Back
          </Button>
        );
      }}
      nextButton={({ currentStep, setCurrentStep, setIsOpen, steps }) => {
        if (!steps) return null;
        const isLastStep = currentStep === steps.length - 1;
        
        return (
          <Button
            variant="contained"
            onClick={() => {
              if (isLastStep) {
                setIsOpen(false);
                onComplete();
              } else {
                setCurrentStep(Math.min(steps.length - 1, currentStep + 1));
              }
            }}
          >
            {isLastStep ? 'Finish' : 'Next'}
          </Button>
        );
      }}
    >
      <TourContent
        isActive={isActive}
        onComplete={onComplete}
        onSkip={onSkip}
      />
    </TourProvider>
  );
};

export default TourWrapper;
