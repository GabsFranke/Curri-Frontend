/**
 * Utility to detect if user has existing profile data
 * Used by both ProfilePdfImportButton and tutorial file upload
 */

import { getSectionData } from '@/lib/api/version';
import logger from '@/lib/logger';

/**
 * Check if user has existing profile data in key sections
 * @returns true if user has data in aboutMe, experience, or education sections
 */
export async function hasExistingProfileData(): Promise<boolean> {
  try {
    // Check key sections in parallel
    const [aboutMe, experience, education] = await Promise.all([
      getSectionData('aboutMe', false).catch(() => ({ active: [], drafts: [] })),
      getSectionData('experience', false).catch(() => ({ active: [], drafts: [] })),
      getSectionData('education', false).catch(() => ({ active: [], drafts: [] })),
    ]);

    const hasData = 
      aboutMe.active.length > 0 ||
      experience.active.length > 0 ||
      education.active.length > 0;

    logger.debug('[profileDetection] Existing profile check:', {
      aboutMeCount: aboutMe.active.length,
      experienceCount: experience.active.length,
      educationCount: education.active.length,
      hasData,
    });

    return hasData;
  } catch (error) {
    logger.error('[profileDetection] Error checking existing profile:', error);
    // Default to false on error (safer to assume no existing data)
    return false;
  }
}

/**
 * Get appropriate message for PDF import based on existing profile data
 * @param fileName - Name of the PDF file being imported
 * @param hasExistingData - Whether user has existing profile data
 * @returns Message to send to the agent
 */
export function getImportMessage(fileName: string, hasExistingData: boolean): string {
  return hasExistingData
    ? `Add information from this PDF to my existing profile: ${fileName}`
    : `Import my profile from this PDF: ${fileName}`;
}
