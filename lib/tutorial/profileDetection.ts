/**
 * Utility to detect if user has existing profile data
 * Used by both ProfilePdfImportButton and tutorial file upload
 */

import { useSection } from '@/hooks/useSection';
import logger from '@/lib/logger';
import { englishCommon, type CommonTranslator } from '@/lib/englishCommon';

/**
 * Check if user has existing profile data in key sections
 * Only checks ABOUT_ME section to minimize API calls
 * 
 * This is a React hook that must be called from a component
 * 
 * @returns Object with hasData boolean and loading state
 */
export function useHasExistingProfileData() {
  // Only check ABOUT_ME section to minimize API calls
  // If user has filled out About Me, they likely have a profile
  // Use includeDrafts=true to ensure we use the same cache as other components
  // This prevents cache conflicts and ensures consistent behavior
  const { active: aboutMeActive, isLoading: aboutMeLoading } = 
    useSection('ABOUT_ME', true);

  // Check if About Me section has data (only check active items)
  // We don't need to check drafts here since we're just detecting if profile exists
  const hasData = aboutMeActive.length > 0;

  logger.debug('[profileDetection] Existing profile check:', {
    aboutMeActive: aboutMeActive.length,
    hasData,
    isLoading: aboutMeLoading,
  });

  return {
    hasData,
    isLoading: aboutMeLoading,
  };
}

/**
 * Get appropriate message for PDF import based on existing profile data
 * @param fileName - Name of the PDF file being imported
 * @param hasExistingData - Whether user has existing profile data
 * @returns Message to send to the agent
 */
export function getImportMessage(fileName: string, hasExistingData: boolean, t: CommonTranslator = englishCommon): string {
  return hasExistingData
    ? t("agentMessages.importExisting", { fileName })
    : t("agentMessages.import", { fileName });
}
