/**
 * TutorialOrchestrator Component
 * 
 * Simplified tutorial flow with linear progression:
 * Welcome → Credits → Profile → Tour → Complete
 * 
 * All steps are always shown with contextual content based on user state.
 */

import React, { useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';

import { useTutorialStore } from '@/store/tutorial/tutorialStore';
import { useChatSessionStore } from '@/store/chatSessionStore';
import { useUiStore } from '@/store/uiStore';
import { useUserSettingsStore } from '@/store/userSettingsStore';
import { useActiveModel } from '@/hooks/useActiveModel';
import { useUserData } from '@/hooks/useUserData';
import TutorialModal from './TutorialModal';
import TourWrapper from './JoyrideWrapper';
import TutorialErrorDialog from './TutorialErrorDialog';
import NoCreditConfirmDialog from './NoCreditConfirmDialog';
import WelcomeStep from './WelcomeStep';
import CreditCheckStep from './CreditCheckStep';
import ProfileImportStep from './ProfileImportStep';
import TourStep from './ReadyForTourStep';
import { handleApiError } from '@/lib/tutorial/apiErrorHandler';
import { handleFileUpload } from '@/lib/tutorial/fileUploadHandler';
import { useHasExistingProfileData } from '@/lib/tutorial/profileDetection';

interface TutorialOrchestratorProps {
  /** The terms are known to be accepted: until then nothing of the tutorial starts. */
  ready: boolean;
  onComplete?: () => void;
}

const TutorialOrchestrator: React.FC<TutorialOrchestratorProps> = ({
  ready,
  onComplete,
}) => {
  const t = useTranslations('app.tutorial.orchestrator');
  const tCommon = useTranslations('common');
  const [isUploading, setIsUploading] = React.useState(false);
  const [showNoCreditDialog, setShowNoCreditDialog] = React.useState(false);

  // User data hook - combines auth, balance, and profile
  const {
    user: auth0User,
    isAuthLoading,
    creditBalance,
    hasProfile,
    profileError,
    isLoading: isDataLoading,
  } = useUserData();

  // Check for existing profile data (will fetch if not cached)
  const { hasData: hasExistingProfile, isLoading: profileCheckLoading } = useHasExistingProfileData();

  // Stores
  const createSessionWithInitialAction = useChatSessionStore(
    (state) => state.createSessionWithInitialAction
  );
  const { setChatDrawerOpen } = useUiStore();
  const { modelGroup, fastModelId, qualityModelId, bestModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId, bestModelId);

  const {
    currentStep,
    isModalOpen,
    isTourActive,
    activeTour,
    currentError,
    isErrorDialogOpen,
    isInitialized,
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

  // Open modal when on an active tutorial step (only after initialization)
  useEffect(() => {
    // Don't open modal until the terms are settled and tutorial progress is loaded
    if (!ready || !isInitialized) {
      return;
    }

    const isComplete = currentStep === 'complete';
    const isSkipped = currentStep === 'skipped';
    
    if (isComplete || isSkipped) {
      return;
    }

    // Open modal for all tutorial steps except when tour is active
    if (!isTourActive) {
      openModal();
    }
  }, [ready, currentStep, isTourActive, openModal, isInitialized]);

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
        // Check if user has credits before proceeding to profile import
        if (creditBalance <= 0) {
          setShowNoCreditDialog(true);
        } else {
          setStep('profile');
        }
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
  }, [currentStep, isDataLoading, creditBalance, setStep, closeModal, startTour]);

  // Handle file upload
  const handleUploadStart = useCallback(async (file: File) => {
    // Don't proceed if still checking for existing profile
    if (profileCheckLoading) {
      return;
    }
    
    setIsUploading(true);
    try {
      const result = await handleFileUpload(
        file,
        createSessionWithInitialAction,
        modelGroup,
        activeModel,
        hasExistingProfile, // Pass the cached value
        undefined,
        tCommon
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
        message: t('unexpectedError'),
        retryable: true,
      });
    }
  }, [openErrorDialog, createSessionWithInitialAction, modelGroup, activeModel, setChatDrawerOpen, hasExistingProfile, profileCheckLoading, t, tCommon]);

  const handleUploadError = useCallback((error: Error) => {
    setIsUploading(false);
    openErrorDialog({
      type: 'upload_failed',
      message: error.message,
      retryable: true,
    });
  }, [openErrorDialog]);

  // Handle no credit dialog actions
  const handleNoCreditConfirm = useCallback(() => {
    setShowNoCreditDialog(false);
    setStep('profile');
  }, [setStep]);

  const handleNoCreditGetCredits = useCallback(() => {
    setShowNoCreditDialog(false);
    // User will be redirected to pricing via the CreditCheckStep button
    // Stay on credits step
  }, []);

  const handleGoBackToCredits = useCallback(() => {
    setStep('credits');
  }, [setStep]);

  // Don't render modal if not authenticated or tutorial is complete/skipped
  // But still render TourWrapper to allow tour restart
  const shouldRenderModal = !(
    !ready ||
    isAuthLoading ||
    !auth0User ||
    currentStep === 'complete' ||
    currentStep === 'skipped'
  );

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
            hasCredits={creditBalance > 0}
            isCheckingProfile={profileCheckLoading}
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
      {shouldRenderModal && (
        <TutorialModal
          step={currentStep}
          isOpen={isModalOpen}
          onClose={handleSkip}
          onSkip={handleSkip}
          onNext={handleModalNext}
          onBack={handleGoBackToCredits}
          showBackButton={currentStep === 'profile' && creditBalance <= 0}
          isLoading={isDataLoading}
        >
          {renderStepContent()}
        </TutorialModal>
      )}

      <TourWrapper
        tour={activeTour}
        isActive={ready && isTourActive}
        onComplete={handleTourComplete}
        onSkip={handleSkip}
      />

      <TutorialErrorDialog
        open={isErrorDialogOpen}
        error={currentError}
        onClose={closeErrorDialog}
      />

      <NoCreditConfirmDialog
        open={showNoCreditDialog}
        onClose={() => setShowNoCreditDialog(false)}
        onConfirm={handleNoCreditConfirm}
        onGetCredits={handleNoCreditGetCredits}
      />
    </>
  );
};

export default TutorialOrchestrator;
