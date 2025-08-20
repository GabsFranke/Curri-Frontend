import useSWR from 'swr';
import { swrArrayFetcher } from '@/lib/swrFetchers';
import logger from '@/lib/logger';

/**
 * Session data structure based on the backend SessionSummaryDto
 * Extended with additional fields that may be available in the future
 */
export interface SessionData {
  id: string;
  titlePreview: string;
  lastActivity: string;
  messageCount?: number;
  lastAgentType?: string | null;
  // Future fields that may be added when backend provides more context
  cvId?: string | null;
  jobTitleContext?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Return type for the useSession hook
 */
export interface UseSessionReturn {
  sessions: SessionData[];
  isLoading: boolean;
  error: Error | null;
  mutate: () => Promise<SessionData[] | undefined>;
  isValidating: boolean;
}

/**
 * SWR hook for fetching and managing user chat sessions
 * 
 * This hook provides:
 * - Automatic caching and revalidation of session data
 * - Loading and error states
 * - Manual revalidation capability
 * - Consistent error handling
 * 
 * @returns UseSessionReturn object with sessions data and state
 * 
 * @example
 * ```tsx
 * const { sessions, isLoading, error, mutate } = useSession();
 * 
 * if (isLoading) return <SessionSkeleton />;
 * if (error) return <ErrorMessage error={error} onRetry={mutate} />;
 * 
 * return (
 *   <div>
 *     {sessions.map(session => (
 *       <SessionItem key={session.id} session={session} />
 *     ))}
 *   </div>
 * );
 * ```
 */
export const useSession = (): UseSessionReturn => {
  const {
    data: sessions = [],
    error,
    isLoading,
    mutate,
    isValidating
  } = useSWR(
    '/api/v1/chat/sessions',
    async (url: string) => {
      const data = await swrArrayFetcher(url);
      return data as SessionData[];
    },
    {
      // Revalidate on window focus to keep sessions fresh
      revalidateOnFocus: false,
      // Revalidate when user comes back online
      revalidateOnReconnect: true,
      // Don't revalidate too frequently to avoid excessive requests
      dedupingInterval: 5000,
      // Keep data fresh but not too aggressive
      refreshInterval: 30000,
      // Retry on error with exponential backoff
      errorRetryCount: 3,
      errorRetryInterval: 1000,
      // Custom error handling
      onError: (error) => {
        logger.error('[useSession] Error fetching sessions:', error);
      },
      onSuccess: (data: SessionData[]) => {
        logger.debug('[useSession] Successfully fetched sessions:', {
          count: data?.length || 0,
          sessionIds: data?.map(s => s.id) || []
        });
      }
    }
  );

  return {
    sessions,
    isLoading,
    error,
    mutate,
    isValidating
  };
};

/**
 * Helper function to find a session by ID
 * @param sessions Array of session data
 * @param sessionId ID of the session to find
 * @returns SessionData or undefined if not found
 */
export const findSessionById = (
  sessions: SessionData[],
  sessionId: string | null
): SessionData | undefined => {
  if (!sessionId) return undefined;
  return sessions.find(session => session.id === sessionId);
};

/**
 * Helper function to get the most recent session
 * @param sessions Array of session data
 * @returns SessionData or undefined if no sessions
 */
export const getMostRecentSession = (
  sessions: SessionData[]
): SessionData | undefined => {
  if (sessions.length === 0) return undefined;
  
  return sessions.reduce((mostRecent, current) => {
    const currentActivity = new Date(current.lastActivity);
    const mostRecentActivity = new Date(mostRecent.lastActivity);
    
    return currentActivity > mostRecentActivity ? current : mostRecent;
  });
};

/**
 * Helper function to filter sessions by agent type
 * @param sessions Array of session data
 * @param agentType Agent type to filter by
 * @returns Filtered array of sessions
 */
export const filterSessionsByAgentType = (
  sessions: SessionData[],
  agentType: string
): SessionData[] => {
  return sessions.filter(session => session.lastAgentType === agentType);
};