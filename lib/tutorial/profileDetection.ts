/**
 * Utility to detect if user has existing profile data
 * Used by both ProfilePdfImportButton and tutorial file upload
 */

import { useSWRConfig } from 'swr';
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
  const { cache } = useSWRConfig();
  
  // Read directly from SWR cache without triggering fetches
  // SWR internally uses a serialized version of array keys
  const aboutMeKey = getSectionCacheKey('ABOUT_ME', true);
  const experienceKey = getSectionCacheKey('EXPERIENCE', true);
  const educationKey = getSectionCacheKey('EDUCATION', true);
  
  // SWR serializes array keys using JSON.stringify with special handling
  // We need to use the same serialization to look up in cache
  const serializeKey = (key: unknown) => {
    if (Array.isArray(key)) {
      return JSON.stringify(key);
    }
    return key as string;
  };
  
  // Get data from cache (returns undefined if not cached)
  const aboutMeData = cache.get(serializeKey(aboutMeKey))?.data as ProfileDataResponse | undefined;
  const experienceData = cache.get(serializeKey(experienceKey))?.data as ProfileDataResponse | undefined;
  const educationData = cache.get(serializeKey(educationKey))?.data as ProfileDataResponse | undefined;

  const hasData = 
    (aboutMeData?.active?.length ?? 0) > 0 ||
    (aboutMeData?.drafts?.length ?? 0) > 0 ||
    (experienceData?.active?.length ?? 0) > 0 ||
    (experienceData?.drafts?.length ?? 0) > 0 ||
    (educationData?.active?.length ?? 0) > 0 ||
    (educationData?.drafts?.length ?? 0) > 0;

  logger.debug('[profileDetection] Existing profile check (cache only):', {
    aboutMeActive: aboutMeData?.active?.length ?? 0,
    aboutMeDrafts: aboutMeData?.drafts?.length ?? 0,
    experienceActive: experienceData?.active?.length ?? 0,
    experienceDrafts: experienceData?.drafts?.length ?? 0,
    educationActive: educationData?.active?.length ?? 0,
    educationDrafts: educationData?.drafts?.length ?? 0,
    hasData,
  });

  return {
    hasData,
    isLoading: false, // We're only reading from cache, so never loading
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
