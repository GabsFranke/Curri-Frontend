/**
 * Tutorial step type - simplified linear flow
 */
export type TutorialStep =
  | 'welcome'
  | 'credits'
  | 'profile'
  | 'tour'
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
 * Tutorial error types
 */
export interface TutorialError {
  type: 'upload_failed' | 'import_failed' | 'navigation_failed' | 'api_error';
  message: string;
  retryable: boolean;
}
