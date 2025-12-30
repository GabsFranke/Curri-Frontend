/**
 * API error handling for tutorial system
 */

import { TutorialError } from '@/types/tutorial.types';
import { createTutorialError } from './errorLogger';

/**
 * Handle API errors
 */
export function handleApiError(error: unknown, context: string): TutorialError {
  return createTutorialError(
    'api_error',
    `API error in ${context}: ${error instanceof Error ? error.message : String(error)}`,
    true
  );
}

/**
 * Handle credit balance check errors
 */
export async function checkCreditBalance(
  userId?: string
): Promise<{ balance: number | null; error?: TutorialError }> {
  try {
    // Use billing/balance endpoint instead of users/me to avoid duplicate request
    const response = await fetch('/api/v1/billing/balance');
    
    if (!response.ok) {
      const error = createTutorialError(
        'api_error',
        'Unable to check credit balance. You can continue with the tutorial.',
        false, // Not retryable, allow progression
        { status: response.status },
        userId
      );
      return { balance: null, error };
    }

    const data = await response.json();
    return { balance: data.balance ?? data.creditBalance ?? 0 };
  } catch (err) {
    const error = createTutorialError(
      'api_error',
      'Network error while checking credits. You can continue with the tutorial.',
      false, // Not retryable, allow progression
      { error: err instanceof Error ? err.message : String(err) },
      userId
    );
    return { balance: null, error };
  }
}

/**
 * Handle profile import status check errors
 */
export async function checkProfileImportStatus(
  userId?: string
): Promise<{ hasProfile: boolean; sectionCount: number; error?: TutorialError }> {
  try {
    const response = await fetch('/api/v1/users/me/profile/sections');
    
    if (!response.ok) {
      const error = createTutorialError(
        'import_failed',
        'Unable to check profile import status. Please try refreshing the page.',
        true,
        { status: response.status },
        userId
      );
      return { hasProfile: false, sectionCount: 0, error };
    }

    const sections = await response.json();
    return {
      hasProfile: sections.length > 0,
      sectionCount: sections.length,
    };
  } catch (err) {
    const error = createTutorialError(
      'import_failed',
      'Network error while checking profile. Please try refreshing the page.',
      true,
      { error: err instanceof Error ? err.message : String(err) },
      userId
    );
    return { hasProfile: false, sectionCount: 0, error };
  }
}

/**
 * Handle navigation errors
 */
export function handleNavigationError(
  targetPath: string,
  err: unknown,
  userId?: string
): TutorialError {
  return createTutorialError(
    'navigation_failed',
    `Unable to navigate to ${targetPath}. The tutorial will continue with the next step.`,
    false, // Not retryable, skip to next step
    {
      targetPath,
      error: err instanceof Error ? err.message : String(err),
    },
    userId
  );
}

/**
 * Handle tutorial progress save errors
 */
export async function saveTutorialProgressWithErrorHandling(
  currentStep: string,
  userId?: string
): Promise<{ success: boolean; error?: TutorialError }> {
  try {
    const response = await fetch('/api/v1/users/me/preferences', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tutorial: { currentStep },
      }),
    });

    if (!response.ok) {
      const error = createTutorialError(
        'api_error',
        'Failed to save tutorial progress. Your progress may not be saved.',
        false, // Not retryable, allow continuation
        { status: response.status, currentStep },
        userId
      );
      return { success: false, error };
    }

    return { success: true };
  } catch (err) {
    const error = createTutorialError(
      'api_error',
      'Network error while saving progress. Your progress may not be saved.',
      false, // Not retryable, allow continuation
      {
        error: err instanceof Error ? err.message : String(err),
        currentStep,
      },
      userId
    );
    return { success: false, error };
  }
}

/**
 * Handle tutorial progress load errors
 */
export async function loadTutorialProgressWithErrorHandling(
  userId?: string
): Promise<{ step: string | null; error?: TutorialError }> {
  try {
    const response = await fetch('/api/v1/users/me');
    
    if (!response.ok) {
      const error = createTutorialError(
        'api_error',
        'Unable to load tutorial progress. Starting from the beginning.',
        false, // Not retryable, use default
        { status: response.status },
        userId
      );
      return { step: null, error };
    }

    const user = await response.json();
    const savedStep = user.preferences?.tutorial?.currentStep;
    return { step: savedStep || null };
  } catch (err) {
    const error = createTutorialError(
      'api_error',
      'Network error while loading progress. Starting from the beginning.',
      false, // Not retryable, use default
      { error: err instanceof Error ? err.message : String(err) },
      userId
    );
    return { step: null, error };
  }
}

/**
 * Determine if error should allow progression with warning
 */
export function shouldAllowProgression(error: TutorialError): boolean {
  // API errors and navigation errors allow progression
  return error.type === 'api_error' || error.type === 'navigation_failed';
}

/**
 * Get appropriate action for error type
 */
export function getErrorAction(error: TutorialError): 'retry' | 'skip' | 'continue' {
  if (error.retryable) {
    return 'retry';
  }
  
  if (shouldAllowProgression(error)) {
    return 'continue';
  }
  
  return 'skip';
}
