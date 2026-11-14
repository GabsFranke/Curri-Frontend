/**
 * useVersionHistory Hook
 * 
 * SWR-based hook for fetching version history data.
 * Fetches the histories of many items in one request, cached by SWR.
 * 
 * Benefits:
 * - Parallel fetching with section data (no waterfall)
 * - Automatic cache sharing across components
 * - Request deduplication for bulk fetches
 */

import useSWR from 'swr';
import { getBulkVersionHistory } from '@/lib/api/version';
import { VersionHistory } from '@/types/profile-schema.types';
import logger from '@/lib/logger';

/**
 * SWR configuration for version history
 */
const VERSION_HISTORY_CONFIG = {
  revalidateOnFocus: false, // Version history doesn't change often
  revalidateOnReconnect: false,
  dedupingInterval: 5000, // Dedupe for 5 seconds
  shouldRetryOnError: true,
  errorRetryCount: 2,
};

/**
 * Generate SWR cache key for bulk version history
 *
 * `versionKeys` names the versions the section shows (`id:status`). A draft
 * the agent adds to an existing item, or one accepted or rejected, changes
 * them while the canonical IDs stay the same, so the key changes and the
 * histories are fetched again instead of lacking that version.
 */
export const getBulkVersionHistoryCacheKey = (
  canonicalIds: string[],
  versionKeys: string[] = []
) => {
  // Sort IDs to ensure consistent cache key regardless of order
  const sortedIds = [...canonicalIds].sort();
  const sortedVersionKeys = [...versionKeys].sort();
  return ['version-history-bulk', sortedIds.join(','), sortedVersionKeys.join(',')];
};

/**
 * Hook to fetch version history for multiple items in bulk
 * 
 * @param canonicalIds - Array of canonical IDs
 * @param enabled - Whether to fetch (default: true)
 * @param versionKeys - `id:status` of the versions shown; a change refetches
 * @returns SWR response with bulk version history
 *
 * @example
 * ```tsx
 * const { data: versionMap, isLoading } = useBulkVersionHistory(['id1', 'id2']);
 * const itemVersions = versionMap?.['id1']?.versions || [];
 * ```
 */
export function useBulkVersionHistory<T = unknown>(
  canonicalIds: string[],
  enabled = true,
  versionKeys: string[] = []
) {
  // Only fetch if we have IDs and enabled
  const shouldFetch = enabled && canonicalIds.length > 0;
  const cacheKey = shouldFetch
    ? getBulkVersionHistoryCacheKey(canonicalIds, versionKeys)
    : null;
  
  // Custom fetcher that doesn't rely on URL string
  const fetcher = () => {
    logger.debug(`[useBulkVersionHistory] Fetching version history for ${canonicalIds.length} items`);
    return getBulkVersionHistory<T>(canonicalIds);
  };
  
  const { data, error, isLoading, mutate: mutateSWR } = useSWR<Record<string, VersionHistory<T>>>(
    cacheKey,
    fetcher,
    // The previous histories stay while a changed key loads, so an open
    // comparison is not closed for having no versions in between
    { ...VERSION_HISTORY_CONFIG, keepPreviousData: true }
  );
  
  return {
    /** Bulk version history data (map of canonical_id -> VersionHistory) */
    data,
    
    /** Error object if request failed */
    error,
    
    /** True if initial load is in progress */
    isLoading,
    
    /** Manually trigger revalidation */
    mutate: mutateSWR,
    
    /** Check if data exists */
    hasData: !!data,
    
    /** Get versions for a specific canonical ID */
    getVersions: (canonicalId: string) => data?.[canonicalId]?.versions || [],
  };
}

