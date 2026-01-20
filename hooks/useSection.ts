/**
 * useSection Hook
 * 
 * SWR-based hook for fetching and caching section data.
 * Replaces manual useEffect + store loading pattern with automatic data fetching.
 * 
 * Benefits:
 * - Eliminates waterfall loading (fetches immediately on render)
 * - Automatic revalidation on focus/reconnect
 * - Request deduplication across components
 * - Built-in caching and stale-while-revalidate
 * - Optimistic UI updates via mutate
 */

import useSWR, { mutate } from 'swr';
import { getSectionData } from '@/lib/api/version';
import { ProfileDataResponse } from '@/types/profile-schema.types';
import logger from '@/lib/logger';

/**
 * SWR configuration for section data
 */
const SWR_CONFIG = {
  // Revalidate on window focus (keep data fresh)
  revalidateOnFocus: true,
  
  // Revalidate on network reconnect
  revalidateOnReconnect: true,
  
  // Dedupe requests within 500ms (reduced for faster SSE updates)
  dedupingInterval: 500,
  
  // Keep data fresh for 30 seconds
  focusThrottleInterval: 30000,
  
  // Retry on error (with exponential backoff)
  shouldRetryOnError: true,
  errorRetryCount: 3,
  errorRetryInterval: 5000,
};

/**
 * Generate SWR cache key for section data
 */
export const getSectionCacheKey = (sectionType: string, includeDrafts = true) => {
  return ['section', sectionType, includeDrafts];
};

/**
 * Hook to fetch section data with SWR
 * 
 * @param sectionType - Section type identifier (e.g., 'experience', 'education')
 * @param includeDrafts - Whether to include draft items (default: true)
 * @returns SWR response with section data, loading state, and error
 * 
 * @example
 * ```tsx
 * const { data, error, isLoading, mutate } = useSection('experience');
 * 
 * if (isLoading) return <Spinner />;
 * if (error) return <Error message={error.message} />;
 * 
 * return <SectionView active={data.active} drafts={data.drafts} />;
 * ```
 */
export function useSection<T = unknown>(
  sectionType: string,
  includeDrafts = true
) {
  const cacheKey = getSectionCacheKey(sectionType, includeDrafts);
  
  // Custom fetcher that doesn't rely on URL string
  const fetcher = () => {
    logger.debug(`[useSection] Fetching section: ${sectionType}, includeDrafts: ${includeDrafts}`);
    return getSectionData<T>(sectionType, includeDrafts);
  };
  
  const { data, error, isLoading, isValidating, mutate: mutateSWR } = useSWR<ProfileDataResponse<T>>(
    cacheKey,
    fetcher,
    SWR_CONFIG
  );
  
  return {
    /** Section data (active and draft items) */
    data,
    
    /** Active items */
    active: data?.active || [],
    
    /** Draft items */
    drafts: data?.drafts || [],
    
    /** Error object if request failed */
    error,
    
    /** True if initial load is in progress */
    isLoading,
    
    /** True if revalidation is in progress (background refresh) */
    isValidating,
    
    /** Manually trigger revalidation */
    mutate: mutateSWR,
    
    /** Check if data exists */
    hasData: !!data,
  };
}

/**
 * Manually revalidate section data across all components
 * 
 * @param sectionType - Section type to revalidate
 * @param includeDrafts - Whether to include drafts
 * 
 * @example
 * ```tsx
 * // After creating a new item
 * await createItem(sectionType, data);
 * revalidateSection(sectionType); // Refresh all components using this section
 * ```
 */
export async function revalidateSection(sectionType: string, includeDrafts = true) {
  const cacheKey = getSectionCacheKey(sectionType, includeDrafts);
  logger.debug(`[revalidateSection] Revalidating section: ${sectionType}, key:`, cacheKey);
  
  // Fetch fresh data and update the cache
  // We need to provide the fetcher since global mutate doesn't have access to the useSWR fetcher
  const result = await mutate(
    cacheKey,
    async () => {
      logger.debug(`[revalidateSection] Fetching fresh data for: ${sectionType}`);
      const freshData = await getSectionData(sectionType, includeDrafts);
      logger.debug(`[revalidateSection] Fresh data fetched for ${sectionType}:`, {
        activeCount: freshData?.active?.length || 0,
        draftsCount: freshData?.drafts?.length || 0,
      });
      return freshData;
    },
    {
      revalidate: true, // Trigger revalidation in all hooks
    }
  );
  
  logger.debug(`[revalidateSection] Revalidation complete for ${sectionType}`);
  return result;
}

/**
 * Optimistically update section data without waiting for server
 * 
 * @param sectionType - Section type to update
 * @param updater - Function to update the data
 * @param includeDrafts - Whether to include drafts
 * 
 * @example
 * ```tsx
 * // Optimistically add new item
 * updateSectionOptimistic('experience', (current) => ({
 *   active: [...(current?.active || []), newItem],
 *   drafts: current?.drafts || [],
 * }));
 * ```
 */
export function updateSectionOptimistic<T = unknown>(
  sectionType: string,
  updater: (current: ProfileDataResponse<T> | undefined) => ProfileDataResponse<T>,
  includeDrafts = true
) {
  const cacheKey = getSectionCacheKey(sectionType, includeDrafts);
  return mutate(cacheKey, updater, { revalidate: false });
}

/**
 * Clear section cache (force refetch on next access)
 * 
 * @param sectionType - Section type to clear (if undefined, clears all sections)
 * 
 * @example
 * ```tsx
 * // Clear specific section
 * clearSectionCache('experience');
 * 
 * // Clear all sections
 * clearSectionCache();
 * ```
 */
export function clearSectionCache(sectionType?: string) {
  if (sectionType) {
    // Clear specific section (both with and without drafts)
    mutate(getSectionCacheKey(sectionType, true), undefined, { revalidate: false });
    mutate(getSectionCacheKey(sectionType, false), undefined, { revalidate: false });
  } else {
    // Clear all section caches
    mutate(
      (key) => Array.isArray(key) && key[0] === 'section',
      undefined,
      { revalidate: false }
    );
  }
}
