/**
 * Utility to detect if user has existing profile data
 * Used by both ProfilePdfImportButton and tutorial file upload
 */

import useSWR from 'swr';
import { getSectionCacheKey } from '@/hooks/useSection';
import { ProfileDataResponse } from '@/types/profile-schema.types';
import logger from '@/lib/logger';

/**
 * Check if user has existing profile data in key sections
 * Reads from SWR cache only - does NOT trigger API calls
 * 
 * This is a React hook that must be called from a component
 * 
 * @returns Object with hasData boolean and loading state
 */
export function useHasExistingProfileData() {
  // Read from SWR cache only (no fetcher, no revalidation)
  const aboutMe = useSWR<ProfileDataResponse>(
    getSectionCacheKey('ABOUT_ME', true),
    null,
    { revalidateOnMount: false, revalidateOnFocus: false }
  );
  
  const experience = useSWR<ProfileDataResponse>(
    getSectionCacheKey('EXPERIENCE', true),
    null,
    { revalidateOnMount: false, revalidateOnFocus: false }
  );
  
  const education = useSWR<ProfileDataResponse>(
    getSectionCacheKey('EDUCATION', true),
    null,
    { revalidateOnMount: false, revalidateOnFocus: false }
  );

  const hasData = 
    (aboutMe.data?.active?.length ?? 0) > 0 ||
    (aboutMe.data?.drafts?.length ?? 0) > 0 ||
    (experience.data?.active?.length ?? 0) > 0 ||
    (experience.data?.drafts?.length ?? 0) > 0 ||
    (education.data?.active?.length ?? 0) > 0 ||
    (education.data?.drafts?.length ?? 0) > 0;

  logger.debug('[profileDetection] Existing profile check (cache only):', {
    aboutMeActive: aboutMe.data?.active?.length ?? 0,
    aboutMeDrafts: aboutMe.data?.drafts?.length ?? 0,
    experienceActive: experience.data?.active?.length ?? 0,
    experienceDrafts: experience.data?.drafts?.length ?? 0,
    educationActive: education.data?.active?.length ?? 0,
    educationDrafts: education.data?.drafts?.length ?? 0,
    hasData,
  });

  return {
    hasData,
    isLoading: aboutMe.isLoading || experience.isLoading || education.isLoading,
  };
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
