/**
 * File upload error handling for tutorial profile import
 * Uses the chat system to trigger profile import agent
 */

import { TutorialError } from '@/types/tutorial.types';
import { createTutorialError } from './errorLogger';
import type { InvokeAgentPayload } from '@/lib/api/agent';
import { getImportMessage } from './profileDetection';

/**
 * Handle file upload via chat session
 */
export async function handleFileUpload(
  file: File,
  createSessionWithInitialAction: (payload: Omit<InvokeAgentPayload, 'session_id'>, file?: File) => { sessionId: string },
  modelGroup: 'fast' | 'quality',
  activeModel: { provider: string | undefined },
  hasExistingData: boolean,
  userId?: string
): Promise<{ success: boolean; error?: TutorialError }> {
  return uploadProfileFile(file, createSessionWithInitialAction, modelGroup, activeModel, hasExistingData, userId);
}

export const ALLOWED_FILE_TYPES = ['application/pdf'];
export const ALLOWED_FILE_EXTENSIONS = ['.pdf'];
export const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB (matching ProfilePdfImportButton)

export interface FileValidationResult {
  valid: boolean;
  error?: TutorialError;
}

/**
 * Validate file type and size
 */
export function validateFile(file: File, userId?: string): FileValidationResult {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    const error = createTutorialError(
      'upload_failed',
      `File size exceeds 2MB limit. Your file is ${(file.size / (1024 * 1024)).toFixed(2)}MB.`,
      true,
      { fileName: file.name, fileSize: file.size },
      userId
    );
    return { valid: false, error };
  }

  // Check file type
  if (file.type !== 'application/pdf') {
    const error = createTutorialError(
      'upload_failed',
      `Invalid file type. Only PDF files are allowed.`,
      true,
      { fileName: file.name, fileType: file.type },
      userId
    );
    return { valid: false, error };
  }

  return { valid: true };
}

/**
 * Handle file upload via chat session (same mechanism as ProfilePdfImportButton)
 */
export async function uploadProfileFile(
  file: File,
  createSessionWithInitialAction: (payload: Omit<InvokeAgentPayload, 'session_id'>, file?: File) => { sessionId: string },
  modelGroup: 'fast' | 'quality',
  activeModel: { provider: string | undefined },
  hasExistingData: boolean,
  userId?: string
): Promise<{ success: boolean; error?: TutorialError }> {
  try {
    // Validate file first
    const validation = validateFile(file, userId);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    // Use provided hasExistingData value (passed from component using hook)
    const message = getImportMessage(file.name, hasExistingData);

    // Create chat session with file upload (same as ProfilePdfImportButton)
    const payload = {
      target_agent_id: 'profiling_coordinator', // Direct routing to profiling coordinator
      user_message: message,
      model_group: modelGroup,
      provider: activeModel.provider || 'openai', // Fallback to openai if provider is undefined
    };

    createSessionWithInitialAction(payload, file);

    return { success: true };
  } catch (err) {
    const error = createTutorialError(
      'upload_failed',
      'Failed to start profile import. Please try again.',
      true,
      { fileName: file.name, error: err instanceof Error ? err.message : String(err) },
      userId
    );
    return { success: false, error };
  }
}

/**
 * Get user-friendly error message for upload errors
 */
export function getUploadErrorMessage(error: TutorialError): string {
  return error.message;
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: TutorialError): boolean {
  return error.retryable;
}
