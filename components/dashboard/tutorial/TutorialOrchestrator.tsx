/**
 * TutorialOrchestrator Component
 * 
 * Simplified tutorial flow with linear progression:
 * Welcome → Credits → Profile → Tour → Complete
 * 
 * All steps are always shown with contextual content based on user state.
 */

import React, { useEffect, useCallback } from 'react';

import { useTutorialStore } from '@/store/tutorial/tutorialStore';
import { useChatSessionStore } from '@/store/chatSessionStore';
import { useUiStore } from '@/store/uiStore';
import { useUserSettingsStore } from '@/store/userSettingsStore';
import { useActiveModel } from '@/hooks/useActiveModel';
import { useUserData } from '@/hooks/useUserData';
import TutorialModal from './TutorialModal';
import TourWrapper from './JoyrideWrapper';
import TutorialErrorDialog from './TutorialErrorDialog';
import WelcomeStep from './WelcomeStep';
import CreditCheckStep from './CreditCheckStep';
import ProfileImportStep from './ProfileImportStep';
import TourStep from './ReadyForTourStep';
import { handleApiError } from '@/lib/tutorial/apiErrorHandler';
import { handleFileUpload } from '@/lib/tutorial/fileUploadHandler';

interface TutorialOrchestratorProps {
  onComplete?: () => void;
}

const TutorialOrchestrator: React.FC<TutorialOrchestratorProps> = ({
  onComplete,
}) => {
  const [isUploading, setIsUploading] = React.useState(false);

  // User data hook - combines auth, balance, and profile
  const {
    user: auth0User,
    isAuthLoading,
    creditBalance,
    hasProfile,
    profileError,
    isLoading: isDataLoading,
  } = useUserData();

  // Stores
  const createSessionWithInitialAction = useChatSessionStore(
    (state) => state.createSessionWithInitialAction
  );
  const { setChatDrawerOpen } = useUiStore();
  const { modelGroup, fastModelId, qualityModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId);

  const {
    currentStep,
    isModalOpen,
    isTourActive,
    activeTour,
    currentError,
    isErrorDialogOpen,
    setStep,
    openModal,
    closeModal,
    startTour,
    completeTour,
    skipTutorial,
    loadTutorialProgress,
    openErrorDialog,
    closeErrorDialog,
  } = useTutorialStore();

  // Initialize tutorial - load saved progress
  useEffect(() => {
    if (!isAuthLoading && auth0User) {
      loadTutorialProgress();
    }
  }, [isAuthLoading, auth0User, loadTutorialProgress]);

  // Open modal when on an active tutorial step
  useEffect(() => {
    const isComplete = currentStep === 'complete';
    const isSkipped = currentStep === 'skipped';
    
    if (isComplete || isSkipped) {
      return;
    }

    // Open modal for all tutorial steps except when tour is active
    if (!isTourActive) {
      openModal();
    }
  }, [currentStep, isTourActive, openModal]);

  // Handle API errors
  useEffect(() => {
    if (profileError) {
      const error = handleApiError(profileError, 'profile_import');
      openErrorDialog(error);
    }
  }, [profileError, openErrorDialog]);

  // Handle tour completion
  const handleTourComplete = useCallback(() => {
    completeTour();
    if (onComplete) {
      onComplete();
    }
  }, [completeTour, onComplete]);

  // Handle skip
  const handleSkip = useCallback(() => {
    skipTutorial();
  }, [skipTutorial]);

  // Handle modal next action - simple linear progression
  const handleModalNext = useCallback(() => {
    // Ensure data is loaded
    if (isDataLoading) {
      console.warn('[Tutorial] Data not loaded yet, cannot proceed');
      return;
    }

    switch (currentStep) {
      case 'welcome':
        setStep('credits');
        break;
      case 'credits':
        setStep('profile');
        break;
      case 'profile':
        setStep('tour');
        break;
      case 'tour':
        closeModal();
        startTour('onboarding');
        break;
      default:
        break;
    }
  }, [currentStep, isDataLoading, setStep, closeModal, startTour]);

  // Handle file upload
  const handleUploadStart = useCallback(async (file: File) => {
    setIsUploading(true);
    try {
      const result = await handleFileUpload(
        file,
        createSessionWithInitialAction,
        modelGroup,
        activeModel
      );
      
      if (result.error) {
        openErrorDialog(result.error);
        setIsUploading(false);
      } else {
        // Open chat drawer to show import progress
        setChatDrawerOpen(true);
        setIsUploading(false);
        // User can continue with tutorial while import happens in background
      }
    } catch (_error) {
      setIsUploading(false);
      openErrorDialog({
        type: 'upload_failed',
        message: 'An unexpected error occurred. Please try again.',
        retryable: true,
      });
    }
  }, [openErrorDialog, createSessionWithInitialAction, modelGroup, activeModel, setChatDrawerOpen]);

  const handleUploadError = useCallback((error: Error) => {
    setIsUploading(false);
    openErrorDialog({
      type: 'upload_failed',
      message: error.message,
      retryable: true,
    });
  }, [openErrorDialog]);

  // Don't render if not authenticated or tutorial is complete/skipped
  if (
    isAuthLoading ||
    !auth0User ||
    currentStep === 'complete' ||
    currentStep === 'skipped'
  ) {
    return null;
  }

  // Render step-specific content
  const renderStepContent = () => {
    switch (currentStep) {
      case 'welcome':
        return <WelcomeStep />;

      case 'credits':
        return (
          <CreditCheckStep 
            creditBalance={creditBalance}
          />
        );
      
      case 'profile':
        return (
          <ProfileImportStep
            onUploadStart={handleUploadStart}
            onUploadError={handleUploadError}
            isUploading={isUploading}
            hasProfile={hasProfile}
          />
        );
      
      case 'tour':
        return <TourStep />;
      
      default:
        return null;
    }
  };

  return (
    <>
      <TutorialModal
        step={currentStep}
        isOpen={isModalOpen}
        onClose={closeModal}
        onSkip={handleSkip}
        onNext={handleModalNext}
        isLoading={isDataLoading}
      >
        {renderStepContent()}
      </TutorialModal>

      <TourWrapper
        tour={activeTour}
        isActive={isTourActive}
        onComplete={handleTourComplete}
        onSkip={handleSkip}
      />

      <TutorialErrorDialog
        open={isErrorDialogOpen}
        error={currentError}
        onClose={closeErrorDialog}
      />
    </>
  );
};

export default TutorialOrchestrator;
