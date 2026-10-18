/**
 * useVersionHistory Hook
 * 
 * SWR-based hook for fetching version history data.
 * Supports both single item and bulk fetching with automatic caching.
 * 
 * Benefits:
 * - Parallel fetching with section data (no waterfall)
 * - Automatic cache sharing across components
 * - Request deduplication for bulk fetches
 */

import useSWR, { mutate } from 'swr';
import { getVersionHistory, getBulkVersionHistory } from '@/lib/api/version';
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
 * Generate SWR cache key for single version history
 */
export const getVersionHistoryCacheKey = (canonicalId: string) => {
  return ['version-history', canonicalId];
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
 * Hook to fetch version history for a single item
 * 
 * @param canonicalId - Canonical ID of the item
 * @param enabled - Whether to fetch (default: true)
 * @returns SWR response with version history
 * 
 * @example
 * ```tsx
 * const { data: versions, isLoading } = useVersionHistory('canonical-123');
 * ```
 */
export function useVersionHistory<T = unknown>(
  canonicalId: string | null | undefined,
  enabled = true
) {
  const cacheKey = canonicalId && enabled ? getVersionHistoryCacheKey(canonicalId) : null;
  
  // Custom fetcher that doesn't rely on URL string
  const fetcher = () => {
    logger.debug(`[useVersionHistory] Fetching version history: ${canonicalId}`);
    return getVersionHistory<T>(canonicalId!);
  };
  
  const { data, error, isLoading, mutate: mutateSWR } = useSWR<VersionHistory<T>>(
    cacheKey,
    fetcher,
    VERSION_HISTORY_CONFIG
  );
  
  return {
    /** Version history data */
    data,
    
    /** Array of versions */
    versions: data?.versions || [],
    
    /** Error object if request failed */
    error,
    
    /** True if initial load is in progress */
    isLoading,
    
    /** Manually trigger revalidation */
    mutate: mutateSWR,
    
    /** Check if data exists */
    hasData: !!data,
  };
}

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
  
  // Populate individual caches from bulk response
  // This allows useVersionHistory to access cached data from bulk fetch
  if (data) {
    Object.entries(data).forEach(([canonicalId, history]) => {
      const individualKey = getVersionHistoryCacheKey(canonicalId);
      mutate(individualKey, history, { revalidate: false });
    });
  }
  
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

/**
 * Manually revalidate version history for an item
 * 
 * @param canonicalId - Canonical ID to revalidate
 * 
 * @example
 * ```tsx
 * await revertToVersion(canonicalId, versionId);
 * revalidateVersionHistory(canonicalId); // Refresh version history
 * ```
 */
export function revalidateVersionHistory(canonicalId: string) {
  const cacheKey = getVersionHistoryCacheKey(canonicalId);
  return mutate(cacheKey);
}

/**
 * Clear version history cache
 * 
 * @param canonicalId - Canonical ID to clear (if undefined, clears all)
 * 
 * @example
 * ```tsx
 * // Clear specific item
 * clearVersionHistoryCache('canonical-123');
 * 
 * // Clear all version histories
 * clearVersionHistoryCache();
 * ```
 */
export function clearVersionHistoryCache(canonicalId?: string) {
  if (canonicalId) {
    // Clear specific item
    mutate(getVersionHistoryCacheKey(canonicalId), undefined, { revalidate: false });
  } else {
    // Clear all version history caches
    mutate(
      (key) => Array.isArray(key) && (key[0] === 'version-history' || key[0] === 'version-history-bulk'),
      undefined,
      { revalidate: false }
    );
  }
}
