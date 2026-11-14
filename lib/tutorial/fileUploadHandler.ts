/**
 * File upload error handling for tutorial profile import
 * Uses the chat system to trigger profile import agent
 */

import { TutorialError } from '@/types/tutorial.types';
import { createTutorialError } from './errorLogger';
import type { InvokeAgentPayload } from '@/lib/api/agent';
import type { ModelGroup } from '@/lib/modelLevels';
import { getImportMessage } from './profileDetection';
import { englishCommon, type CommonTranslator } from '@/lib/englishCommon';

export const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB (matching ProfilePdfImportButton)

export interface FileValidationResult {
  valid: boolean;
  error?: TutorialError;
}

/**
 * Validate file type and size
 */
export function validateFile(file: File, userId?: string, t: CommonTranslator = englishCommon): FileValidationResult {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    const error = createTutorialError(
      'upload_failed',
      t('fileUpload.tooLarge', { size: file.size / (1024 * 1024) }),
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
      t('fileUpload.notPdf'),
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
export async function handleFileUpload(
  file: File,
  createSessionWithInitialAction: (payload: Omit<InvokeAgentPayload, 'session_id'>, file?: File) => { sessionId: string },
  modelGroup: ModelGroup,
  activeModel: { provider: string | undefined },
  hasExistingData: boolean,
  userId?: string,
  t: CommonTranslator = englishCommon
): Promise<{ success: boolean; error?: TutorialError }> {
  try {
    // Validate file first
    const validation = validateFile(file, userId, t);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    // Use provided hasExistingData value (passed from component using hook)
    const message = getImportMessage(file.name, hasExistingData, t);

    // Create chat session with file upload (same as ProfilePdfImportButton)
    const payload = {
      user_message: message,
      model_group: modelGroup,
      provider: activeModel.provider,
    };

    createSessionWithInitialAction(payload, file);

    return { success: true };
  } catch (err) {
    const error = createTutorialError(
      'upload_failed',
      t('fileUpload.startFailed'),
      true,
      { fileName: file.name, error: err instanceof Error ? err.message : String(err) },
      userId
    );
    return { success: false, error };
  }
}
