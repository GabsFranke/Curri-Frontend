/**
 * TutorialOrchestrator Component
 * 
 * Main controller component that manages tutorial state and flow.
 * Coordinates modal and tour transitions, watches for state changes,
 * and persists tutorial progress.
 */

import React, { useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@auth0/nextjs-auth0';
import useSWR from 'swr';
// Removed unused imports

import { useTutorialStore } from '@/store/tutorial/tutorialStore';
import { swrFetcher, swrArrayFetcher } from '@/lib/swrFetchers';
import { useChatSessionStore } from '@/store/chatSessionStore';
import { useUiStore } from '@/store/uiStore';
import { useUserSettingsStore } from '@/store/userSettingsStore';
import { useActiveModel } from '@/hooks/useActiveModel';
import TutorialModal from './TutorialModal';
import TourWrapper from './JoyrideWrapper';
import TutorialErrorDialog from './TutorialErrorDialog';
import WelcomeStep from './WelcomeStep';
import CreditCheckStep from './CreditCheckStep';
import ProfileImportStep from './ProfileImportStep';
import ReadyForTourStep from './ReadyForTourStep';
import { handleApiError } from '@/lib/tutorial/apiErrorHandler';
import { handleFileUpload } from '@/lib/tutorial/fileUploadHandler';
import type { InvokeAgentPayload as _InvokeAgentPayload } from '@/lib/api/agent';

interface TutorialOrchestratorProps {
  onComplete?: () => void;
}

interface UserData {
  creditBalance: number;
  preferences?: {
    tutorial?: {
      currentStep: string;
    };
  };
}

interface ProfileSection {
  id: string;
  sectionType: string;
}

const TutorialOrchestrator: React.FC<TutorialOrchestratorProps> = ({
  onComplete,
}) => {
  const router = useRouter();
  const { user: auth0User, isLoading: isAuthLoading } = useUser();

  const [isUploading, setIsUploading] = React.useState(false);

  // Chat and UI stores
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
    isImporting,
    devMode,
    mockUserData,
    setStep,
    openModal,
    closeModal,
    startTour,
    completeTour,
    skipTutorial,
    loadTutorialProgress,
    openErrorDialog,
    closeErrorDialog,
    setIsImporting,
  } = useTutorialStore();

  // Fetch user data
  const { data: userData, error: userError } = useSWR<UserData>(
    auth0User ? '/api/v1/users/me' : null,
    async (url: string) => {
      try {
        const data = await swrFetcher(url);
        console.log('[Tutorial] User data fetched:', data);
        return data as UserData;
      } catch (error) {
        console.error('Failed to fetch user data:', error);
        throw error;
      }
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
      onError: (err) => {
        console.error('SWR error fetching user data:', err);
      },
    }
  );

  // Fetch profile sections
  const { data: profileSections, error: profileError } = useSWR<ProfileSection[]>(
    auth0User ? '/api/v1/users/me/profile/sections' : null,
    async (url: string) => {
      try {
        const data = await swrArrayFetcher(url);
        return data as ProfileSection[];
      } catch (error) {
        console.error('Failed to fetch profile sections:', error);
        throw error;
      }
    },
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
      onError: (err) => {
        console.error('SWR error fetching profile sections:', err);
      },
    }
  );

  // Initialize tutorial on mount - load progress first
  const [isInitialized, setIsInitialized] = React.useState(false);
  const loadAttemptedRef = React.useRef(false);

  useEffect(() => {
    if (!isAuthLoading && auth0User && !isInitialized && !loadAttemptedRef.current) {
      loadAttemptedRef.current = true;
      loadTutorialProgress().then(() => {
        setIsInitialized(true);
      });
    }
  }, [isAuthLoading, auth0User, loadTutorialProgress, isInitialized]);

  // Determine initial step based on user state - only after initialization
  useEffect(() => {
    // Wait for initialization to complete
    if (!isInitialized) {
      return;
    }

    // Don't run any logic if tutorial is complete or skipped (unless in dev mode)
    if (!devMode && (currentStep === 'complete' || currentStep === 'skipped')) {
      return;
    }

    if (!userData) {
      return;
    }

    const hasCredits = userData.creditBalance > 0;
    const hasProfile = profileSections && profileSections.length > 0;

    console.log('[Tutorial] State check:', {
      currentStep,
      hasCredits,
      creditBalance: userData.creditBalance,
      hasProfile,
      profileSectionsCount: profileSections?.length || 0,
    });

    // Welcome step - always show on first load
    if (currentStep === 'welcome') {
      console.log('[Tutorial] Opening welcome modal');
      openModal();
      return;
    }

    // Auto-advance if user already has credits and we're on the credit check step
    if (currentStep === 'needs_credits' && hasCredits) {
      console.log('[Tutorial] Auto-advancing from needs_credits to needs_import');
      setStep('needs_import');
      return;
    }

    // Only auto-open modal if we're in a state that needs user action
    if (currentStep === 'needs_credits' && !hasCredits) {
      console.log('[Tutorial] Opening modal for credit check');
      openModal();
    } else if (currentStep === 'needs_import' && hasCredits && !hasProfile) {
      console.log('[Tutorial] Opening modal for profile import');
      openModal();
    } else if (currentStep === 'ready_for_tour') {
      console.log('[Tutorial] Opening modal for tour prompt');
      openModal();
    } else if (currentStep === 'importing' && !isTourActive) {
      // If user is in importing state but tour isn't active (e.g., after page refresh),
      // start the tour automatically
      console.log('[Tutorial] Auto-starting tour for importing state');
      startTour('onboarding');
    }
     
  }, [isInitialized, userData, profileSections, currentStep, openModal, setStep, isTourActive, startTour, devMode]);

  // Credit balance watcher - handles when user gets credits during the tutorial
  useEffect(() => {
    if (!isInitialized || (!devMode && (currentStep === 'complete' || currentStep === 'skipped'))) {
      return;
    }
    if (currentStep === 'needs_credits' && userData && userData.creditBalance > 0) {
      setStep('needs_import');
      openModal();
    }
  }, [isInitialized, userData, userData?.creditBalance, currentStep, setStep, openModal, devMode]);

  // Profile import watcher - just mark as complete when done
  useEffect(() => {
    if (!isInitialized || (!devMode && (currentStep === 'complete' || currentStep === 'skipped'))) {
      return;
    }
    if (
      currentStep === 'importing' &&
      profileSections &&
      profileSections.length > 0
    ) {
      // Import complete - tour is already running, just mark tutorial as complete
      setStep('complete');
    }
  }, [isInitialized, profileSections, currentStep, setStep, devMode]);

  // Handle API errors
  useEffect(() => {
    if (userError) {
      const error = handleApiError(userError, 'credit_check');
      openErrorDialog(error);
    }
    if (profileError) {
      const error = handleApiError(profileError, 'profile_import');
      openErrorDialog(error);
    }
  }, [userError, profileError, openErrorDialog]);

  // Handle tour completion
  const handleTourComplete = useCallback(() => {
    completeTour();
    setIsImporting(false); // Clear importing flag
    if (onComplete) {
      onComplete();
    }
  }, [completeTour, setIsImporting, onComplete]);

  // Handle skip
  const handleSkip = useCallback(() => {
    skipTutorial();
    setIsImporting(false); // Clear importing flag
  }, [skipTutorial, setIsImporting]);

  // Handle modal next action
  const handleModalNext = useCallback(() => {
    if (currentStep === 'welcome') {
      // Route based on user state
      const hasCredits = userData && userData.creditBalance > 0;
      const hasProfile = profileSections && profileSections.length > 0;

      console.log('[Tutorial] Routing from welcome:', { 
        hasCredits, 
        hasProfile,
        profileSectionsCount: profileSections?.length || 0,
        creditBalance: userData?.creditBalance 
      });

      if (!hasCredits) {
        setStep('needs_credits');
      } else if (!hasProfile) {
        setStep('needs_import');
      } else {
        // User has both credits and profile - start tour immediately
        closeModal();
        startTour('onboarding');
        setStep('importing');
      }
    } else if (currentStep === 'needs_credits') {
      // If user has credits, advance to next step
      if (userData && userData.creditBalance > 0) {
        setStep('needs_import');
      } else {
        // Navigate to pricing page
        router.push('/pricing');
      }
    } else if (currentStep === 'needs_import') {
      // User chose to skip import - go to tour step
      setStep('ready_for_tour');
    } else if (currentStep === 'ready_for_tour') {
      // Start the tour
      closeModal();
      startTour('onboarding');
      setStep('importing');
    }
  }, [currentStep, closeModal, startTour, router, userData, setStep, profileSections]);

  // Handle file upload
  const handleUploadStart = useCallback(async (file: File) => {
    setIsUploading(true);
    setIsImporting(true); // Mark that user is importing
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
        setIsImporting(false);
      } else {
        // Open chat drawer to show import progress
        setChatDrawerOpen(true);
        // Move to ready_for_tour step instead of starting tour immediately
        setStep('ready_for_tour');
        openModal();
        setIsUploading(false);
        // Keep isImporting true - it will be cleared when tour completes
      }
    } catch (_error) {
      setIsUploading(false);
      setIsImporting(false);
      openErrorDialog({
        type: 'upload_failed',
        message: 'An unexpected error occurred. Please try again.',
        retryable: true,
      });
    }
  }, [setStep, openModal, openErrorDialog, createSessionWithInitialAction, modelGroup, activeModel, setChatDrawerOpen, setIsImporting]);

  const handleUploadError = useCallback((error: Error) => {
    setIsUploading(false);
    openErrorDialog({
      type: 'upload_failed',
      message: error.message,
      retryable: true,
    });
  }, [openErrorDialog]);

  // Don't render if not authenticated or tutorial is complete/skipped (unless in dev mode)
  if (
    isAuthLoading ||
    !auth0User ||
    (!devMode && (currentStep === 'complete' || currentStep === 'skipped'))
  ) {
    return null;
  }

  const hasCredits = devMode && mockUserData 
    ? mockUserData.hasCredits 
    : userData ? userData.creditBalance > 0 : false;
  const hasProfile = devMode && mockUserData 
    ? mockUserData.hasProfile 
    : profileSections ? profileSections.length > 0 : false;

  const userDataForModal = devMode && mockUserData 
    ? mockUserData 
    : {
        hasCredits,
        hasProfile,
        creditBalance: userData?.creditBalance || 0,
      };

  console.log('[TutorialOrchestrator] userData calculation:', {
    devMode,
    mockUserData,
    hasCredits,
    hasProfile,
    userDataForModal,
  });

  // Render step-specific content
  const renderStepContent = () => {
    switch (currentStep) {
      case 'welcome':
        return <WelcomeStep />;

      case 'needs_credits':
        return (
          <CreditCheckStep 
            creditBalance={userData?.creditBalance || 0}
            onContinue={() => setStep('needs_import')}
          />
        );
      
      case 'needs_import':
        return (
          <ProfileImportStep
            onUploadStart={handleUploadStart}
            onUploadError={handleUploadError}
            isUploading={isUploading}
          />
        );
      
      case 'ready_for_tour':
        return <ReadyForTourStep isImporting={isImporting} />;
      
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
        userData={userDataForModal}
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
