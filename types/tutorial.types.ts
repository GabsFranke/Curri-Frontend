/**
 * Tutorial step type
 */
export type TutorialStep =
  | 'welcome'
  | 'needs_credits'
  | 'needs_import'
  | 'importing'
  | 'ready_for_tour'
  | 'complete'
  | 'skipped';

/**
 * Tutorial orchestrator component props
 */
export interface TutorialOrchestratorProps {
  user: {
    id: string;
    creditBalance: number;
    preferences?: {
      tutorial?: {
        currentStep?: TutorialStep;
        completedAt?: string | null;
        skippedAt?: string | null;
        profileTourCompleted?: boolean;
        dashboardTourCompleted?: boolean;
      };
    };
  };
  onComplete?: () => void;
}

/**
 * Tutorial modal component props
 */
export interface TutorialModalProps {
  step: TutorialStep;
  isOpen: boolean;
  onClose: () => void;
  onSkip: () => void;
  onNext: () => void;
  userData: {
    hasCredits: boolean;
    hasProfile: boolean;
    creditBalance: number;
  };
}

/**
 * Profile import step component props
 */
export interface ProfileImportStepProps {
  onUploadStart: (file: File) => void;
  onUploadError: (error: Error) => void;
  isUploading: boolean;
}

/**
 * Joyride wrapper component props (now using @reactour/tour)
 */
export interface JoyrideWrapperProps {
  tour: 'onboarding' | null;
  isActive: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

/**
 * Tutorial error types
 */
export interface TutorialError {
  type: 'upload_failed' | 'import_failed' | 'navigation_failed' | 'api_error';
  message: string;
  retryable: boolean;
}

/**
 * Tutorial event for analytics tracking
 */
export interface TutorialEvent {
  userId: string;
  eventType:
    | 'step_started'
    | 'step_completed'
    | 'step_skipped'
    | 'tutorial_completed'
    | 'tutorial_skipped';
  step: TutorialStep;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

/**
 * User preferences extension for tutorial state
 */
export interface UserTutorialPreferences {
  currentStep: TutorialStep;
  completedAt: Date | null;
  skippedAt: Date | null;
  onboardingTourCompleted: boolean;
}

/**
 * Tour step configuration for @reactour/tour
 */
export interface TourStepConfig {
  selector: string;
  content: string;
  position?: 'top' | 'right' | 'bottom' | 'left' | 'center';
  padding?: number;
}
