import useSWR from 'swr';
import logger from '@/lib/logger';

/**
 * Hook to check if waitlist is enabled
 * Falls back to environment variable if API call fails
 */
export function useWaitlistEnabled() {
  const { data, error, isLoading } = useSWR<{ enabled: boolean }>(
    '/api/v1/waitlist/enabled',
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // Cache for 1 minute
      onError: (err) => {
        logger.error('Failed to fetch waitlist enabled status', err);
      },
    }
  );

  // Fallback to environment variable if API call fails
  const envEnabled = process.env.NEXT_PUBLIC_WAITLIST_ENABLED !== 'false';
  
  // Use API response if available, otherwise use env variable
  const enabled = data?.enabled ?? envEnabled;

  return {
    enabled,
    isLoading,
    error,
  };
}
