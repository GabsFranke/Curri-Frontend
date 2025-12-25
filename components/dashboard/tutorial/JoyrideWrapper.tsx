import React, { useMemo } from 'react';
import { TourProvider, useTour } from '@reactour/tour';
import { useTheme, useMediaQuery } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import type { StepType } from '@reactour/tour';
import { usePanelStore } from '@/store/panelStore';

interface TourWrapperProps {
  tour: 'onboarding' | null;
  isActive: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

const TourContent: React.FC<Omit<TourWrapperProps, 'tour'>> = ({
  isActive,
}) => {
  const { setIsOpen, currentStep, steps } = useTour();

  React.useEffect(() => {
    setIsOpen(isActive);
  }, [isActive, setIsOpen]);

  React.useEffect(() => {
    // When tour reaches the end, handled by Next button
    if (isActive && currentStep === steps.length - 1) {
      // Completion handled by nextButton callback
    }
  }, [currentStep, steps.length, isActive]);

  return null;
};

const TourWrapper: React.FC<TourWrapperProps> = ({
  tour,
  isActive,
  onComplete,
  onSkip,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { closePanels } = usePanelStore();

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
      {
        selector: '.chat-panel',
        content: 'Your AI assistant is here to help. Ask questions, get suggestions, or request improvements to your profile and CVs.',
        position: isMobile ? 'center' : 'left',
      },
      {
        selector: '.main-content-area',
        content: 'This is your main workspace where you\'ll manage your profile, customize CVs, and preview templates.',
        position: 'center',
      },
      {
        selector: isMobile ? '.panel-container' : '.panel-button-strip',
        content: 'These side panels are your persistent toolkit - always accessible for managing CVs, browsing templates, and customizing styles. Let\'s explore each one!',
        position: isMobile 
          ? 'top' 
          : ((positionProps: { top: number; right: number; bottom: number; left: number; width: number; height: number }) => {
              return [positionProps.right, positionProps.top] as [number, number];
            }) as ((positionProps: { top: number; right: number; bottom: number; left: number; width: number; height: number }) => [number, number]),
      },
      {
        selector: '[data-panel-button="cv-generator"]',
        content: 'CV Generator: Create tailored CVs for specific job applications using AI.',
        position: 'right',
        mutationObservables: ['.panel-container', '[data-panel-button="cv-generator"]'],
        resizeObservables: ['.panel-container', '[data-panel-button="cv-generator"]'],
        stepInteraction: false,
        action: (elem) => {
          const button = elem as HTMLElement;
          button?.click();
        },
      },
      {
        selector: '[data-panel-button="cv-lists"]',
        content: 'CV List: View and manage all your generated CVs in one place.',
        position: 'right',
        mutationObservables: ['.panel-container', '[data-panel-button="cv-lists"]'],
        resizeObservables: ['.panel-container', '[data-panel-button="cv-lists"]'],
        stepInteraction: false,
        action: (elem) => {
          const button = elem as HTMLElement;
          button?.click();
        },
      },
      {
        selector: '[data-panel-button="cv-templates"]',
        content: 'Templates: Browse and select from professional CV templates.',
        position: 'right',
        mutationObservables: ['.panel-container', '[data-panel-button="cv-templates"]'],
        resizeObservables: ['.panel-container', '[data-panel-button="cv-templates"]'],
        stepInteraction: false,
        action: (elem) => {
          const button = elem as HTMLElement;
          button?.click();
        },
      },
      {
        selector: '[data-panel-button="style-editor"]',
        content: 'Style Editor: Customize colors, fonts, and spacing for your active CV or template - changes update in real-time.',
        position: 'right',
        mutationObservables: ['.panel-container', '[data-panel-button="style-editor"]'],
        resizeObservables: ['.panel-container', '[data-panel-button="style-editor"]'],
        stepInteraction: false,
        action: (elem) => {
          const button = elem as HTMLElement;
          button?.click();
        },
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
          backgroundColor: theme.palette.background.paper,
          borderRadius: (theme.shape.borderRadius as number) * 2,
          padding: isMobile ? 16 : 20,
          paddingTop: isMobile ? 20 : 24, // Extra padding at top for close button
          paddingRight: isMobile ? 40 : 44, // Extra padding on right for close button
          maxWidth: isMobile ? '90vw' : 400,
          boxShadow: theme.shadows[8],
          color: theme.palette.text.primary,
          zIndex: theme.zIndex.modal + 1,
        }),
        maskArea: (base) => ({
          ...base,
          rx: (theme.shape.borderRadius as number) * 2,
        }),
        maskWrapper: (base) => ({
          ...base,
          zIndex: theme.zIndex.modal,
        }),
        badge: (base) => ({
          ...base,
          backgroundColor: theme.palette.primary.main,
          color: theme.palette.primary.contrastText,
        }),
        controls: (base) => ({
          ...base,
          marginTop: isMobile ? 16 : 12,
        }),
        close: (base) => ({
          ...base,
          position: 'absolute',
          top: isMobile ? 8 : 12,
          right: isMobile ? 8 : 12,
          width: isMobile ? 32 : 28,
          height: isMobile ? 32 : 28,
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: theme.palette.text.secondary,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          borderRadius: '50%',
          transition: 'all 0.2s ease-in-out',
          '&:hover': {
            backgroundColor: theme.palette.action.hover,
            color: theme.palette.text.primary,
          },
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
          <button
            onClick={onClick}
            style={{
              position: 'absolute',
              top: isMobile ? 8 : 12,
              right: isMobile ? 8 : 12,
              width: isMobile ? 32 : 28,
              height: isMobile ? 32 : 28,
              padding: 0,
              border: 'none',
              background: 'transparent',
              color: theme.palette.text.secondary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              borderRadius: '50%',
              transition: 'all 0.2s ease-in-out',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = theme.palette.action.hover;
              e.currentTarget.style.color = theme.palette.text.primary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = theme.palette.text.secondary;
            }}
          >
            <CloseIcon sx={{ fontSize: isMobile ? 20 : 18 }} />
          </button>
        ),
      }}
      onClickMask={({ setIsOpen }) => {
        setIsOpen(false);
        closePanels();
        onSkip();
      }}
      onClickClose={({ setIsOpen }) => {
        setIsOpen(false);
        closePanels();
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
          <button
            onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
            style={{
              background: 'transparent',
              border: 'none',
              color: theme.palette.text.secondary,
              cursor: 'pointer',
              padding: isMobile ? '10px 20px' : '8px 16px',
              fontSize: isMobile ? 14 : 15,
              minHeight: isMobile ? 44 : 36,
              minWidth: isMobile ? 80 : 70,
            }}
          >
            Back
          </button>
        );
      }}
      nextButton={({ currentStep, setCurrentStep, setIsOpen, steps }) => {
        if (!steps) return null;
        const isLastStep = currentStep === steps.length - 1;
        
        return (
          <button
            onClick={() => {
              if (isLastStep) {
                setIsOpen(false);
                closePanels();
                onComplete();
              } else {
                setCurrentStep(Math.min(steps.length - 1, currentStep + 1));
              }
            }}
            style={{
              background: theme.palette.primary.main,
              color: theme.palette.primary.contrastText,
              border: 'none',
              borderRadius: (theme.shape.borderRadius as number) * 2,
              cursor: 'pointer',
              padding: isMobile ? '10px 20px' : '8px 16px',
              fontSize: isMobile ? 14 : 15,
              fontWeight: 500,
              minHeight: isMobile ? 44 : 36,
              minWidth: isMobile ? 80 : 70,
            }}
          >
            {isLastStep ? 'Finish' : 'Next'}
          </button>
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
