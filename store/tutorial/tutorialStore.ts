import { create } from 'zustand';
import { TutorialError, TutorialStep } from '@/types/tutorial.types';
import { axiosInstance } from '@/lib/api';

export interface TutorialState {
  // State
  currentStep: TutorialStep;
  isModalOpen: boolean;
  isTourActive: boolean;
  activeTour: 'onboarding' | null;
  currentError: TutorialError | null;
  isErrorDialogOpen: boolean;
  isImporting: boolean; // Track if user is currently importing
  devMode: boolean; // Dev mode bypasses orchestrator guards
  mockUserData: { hasCredits: boolean; hasProfile: boolean; creditBalance: number } | null; // Mock data for testing
  isInitialized: boolean; // Track if tutorial progress has been loaded

  // Actions
  setStep: (step: TutorialStep) => void;
  openModal: () => void;
  closeModal: () => void;
  startTour: (tour: 'onboarding') => void;
  completeTour: () => void;
  skipTutorial: () => void;
  /** Resolves false when the new step could not be saved. */
  resetTutorial: () => Promise<boolean>;
  setError: (error: TutorialError | null) => void;
  openErrorDialog: (error: TutorialError) => void;
  closeErrorDialog: () => void;
  clearError: () => void;
  setIsImporting: (isImporting: boolean) => void;
  setDevMode: (devMode: boolean) => void;
  setMockUserData: (data: { hasCredits: boolean; hasProfile: boolean; creditBalance: number } | null) => void;

  // Async actions
  /** Resolves false when the save failed. */
  saveTutorialProgress: () => Promise<boolean>;
  loadTutorialProgress: () => Promise<void>;
}

export const useTutorialStore = create<TutorialState>((set, get) => ({
  // Initial state
  currentStep: 'welcome',
  isModalOpen: false,
  isTourActive: false,
  activeTour: null,
  currentError: null,
  isErrorDialogOpen: false,
  isImporting: false,
  devMode: false,
  mockUserData: null,
  isInitialized: false,

  // Actions
  setStep: (step) => {
    set({ currentStep: step });
    get().saveTutorialProgress();
  },

  openModal: () => {
    const { currentStep } = get();
    // Don't open modal if tutorial is complete or skipped
    if (currentStep === 'complete' || currentStep === 'skipped') {
      return;
    }
    set({ isModalOpen: true });
  },
  
  closeModal: () => set({ isModalOpen: false }),

  startTour: (tour) =>
    set({
      isTourActive: true,
      activeTour: tour,
      isModalOpen: false,
    }),

  completeTour: () => {
    set({
      isTourActive: false,
      activeTour: null,
      currentStep: 'complete',
    });
    get().saveTutorialProgress();
  },

  skipTutorial: () => {
    set({
      currentStep: 'skipped',
      isModalOpen: false,
      isTourActive: false,
      activeTour: null,
    });
    get().saveTutorialProgress();
  },

  resetTutorial: () => {
    set({
      currentStep: 'welcome',
      isModalOpen: true,
      isTourActive: false,
      activeTour: null,
      currentError: null,
      isErrorDialogOpen: false,
    });
    return get().saveTutorialProgress();
  },

  setError: (error) => set({ currentError: error }),

  openErrorDialog: (error) =>
    set({
      currentError: error,
      isErrorDialogOpen: true,
    }),

  closeErrorDialog: () => set({ isErrorDialogOpen: false }),

  clearError: () =>
    set({
      currentError: null,
      isErrorDialogOpen: false,
    }),

  setIsImporting: (isImporting) => set({ isImporting }),

  setDevMode: (devMode) => set({ devMode }),

  setMockUserData: (data) => set({ mockUserData: data }),

  saveTutorialProgress: async () => {
    const { currentStep } = get();
    try {
      await axiosInstance.patch('/api/v1/users/me/preferences', {
        tutorial: { currentStep },
      });
      return true;
    } catch (error) {
      console.error('Failed to save tutorial progress:', error);
      return false;
    }
  },

  loadTutorialProgress: async () => {
    try {
      const response = await axiosInstance.get('/api/v1/users/me');
      const savedStep = response.data?.preferences?.tutorial?.currentStep;
      if (savedStep) {
        // If tutorial is complete or skipped, ensure modal is closed
        if (savedStep === 'complete' || savedStep === 'skipped') {
          set({ 
            currentStep: savedStep,
            isModalOpen: false,
            isTourActive: false,
            activeTour: null,
            isInitialized: true,
          });
        } else {
          set({ 
            currentStep: savedStep,
            isInitialized: true,
          });
        }
      } else {
        // No saved progress, mark as initialized with default state
        set({ isInitialized: true });
      }
    } catch (error) {
      console.error('Failed to load tutorial progress:', error);
      // Even on error, mark as initialized to prevent blocking
      set({ isInitialized: true });
    }
  },
}));
