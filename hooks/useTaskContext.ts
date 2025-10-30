import { useMemo } from "react";
import { useSession, findSessionById } from "@/hooks/useSession";
import logger from "@/lib/logger";

/**
 * Task context derived from session data
 * Contains information needed for CV generation and task management
 */
export interface TaskContext {
  cvId: string | null;
  jobTitleContext: string | null;
  sessionId: string | null;
  agentType?: string | null;
  currentStep?: string | null;
}

/**
 * Return type for the useTaskContext hook
 */
export interface UseTaskContextReturn {
  taskContext: TaskContext;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Hook that derives task context from SWR-managed session data
 *
 * This hook provides task context without making additional API calls,
 * instead deriving the context from existing session data managed by SWR.
 *
 * @param focusedSessionId - The currently focused session ID
 * @returns Task context derived from session data
 *
 * @example
 * ```tsx
 * const { focusedSessionId } = useChatSessionStore();
 * const { taskContext, isLoading } = useTaskContext(focusedSessionId);
 *
 * if (isLoading) return <TaskContextSkeleton />;
 *
 * return (
 *   <div>
 *     {taskContext.cvId && <CVPreview cvId={taskContext.cvId} />}
 *     {taskContext.jobTitleContext && (
 *       <JobContext context={taskContext.jobTitleContext} />
 *     )}
 *   </div>
 * );
 * ```
 */
export const useTaskContext = (
  focusedSessionId: string | null
): UseTaskContextReturn => {
  const { sessions, isLoading, error } = useSession();

  /**
   * Derive task context from session data
   * This computation is memoized to avoid unnecessary recalculations
   */
  const taskContext = useMemo((): TaskContext => {
    // If no focused session, return empty context
    if (!focusedSessionId) {
      logger.debug("[useTaskContext] No focused session ID provided");
      return {
        cvId: null,
        jobTitleContext: null,
        sessionId: null,
        agentType: null,
        currentStep: null,
      };
    }

    // Find the focused session in the sessions data
    const focusedSession = findSessionById(sessions, focusedSessionId);

    if (!focusedSession) {
      logger.debug(
        "[useTaskContext] Focused session not found in sessions data:",
        {
          focusedSessionId,
          availableSessions: sessions.map((s) => s.id),
        }
      );

      return {
        cvId: null,
        jobTitleContext: null,
        sessionId: focusedSessionId,
        agentType: null,
        currentStep: null,
      };
    }

    // Derive context from session data
    // Note: cvId and jobTitleContext are no longer stored in session data
    // Use CV management store for active context instead
    const context: TaskContext = {
      cvId: null,
      jobTitleContext: null,
      sessionId: focusedSessionId,
      agentType: focusedSession.lastAgentType || null,
      currentStep: null, // This could be derived from session state in the future
    };

    logger.debug("[useTaskContext] Derived task context:", {
      focusedSessionId,
      context,
      sessionData: {
        titlePreview: focusedSession.titlePreview,
        lastActivity: focusedSession.lastActivity,
        messageCount: focusedSession.messageCount,
      },
    });

    return context;
  }, [focusedSessionId, sessions]);

  /**
   * Loading state is based on session data availability
   * We're loading if sessions are still being fetched
   */
  const contextIsLoading = useMemo(() => {
    // If there's no session ID, we're not loading context.
    if (!focusedSessionId) {
      return false;
    }

    // All sessions now use proper UUIDs, so we always try to load from server

    // If sessions are still loading from the server, context is also loading.
    if (isLoading) {
      return true;
    }

    // If sessions are loaded but the focused session is not found, it's a new session.
    // New sessions should not be in a loading state.
    if (!isLoading && sessions.length > 0) {
      return false; // Don't show loading for new sessions
    }

    return false;
  }, [focusedSessionId, isLoading, sessions]);

  return {
    taskContext,
    isLoading: contextIsLoading,
    error,
  };
};

/**
 * Helper function to check if a task context has CV data
 * @param taskContext The task context to check
 * @returns True if the context has a CV ID
 */
export const hasTaskContextCv = (taskContext: TaskContext): boolean => {
  return taskContext.cvId !== null;
};

/**
 * Helper function to check if a task context has job context
 * @param taskContext The task context to check
 * @returns True if the context has job title context
 */
export const hasTaskContextJob = (taskContext: TaskContext): boolean => {
  return taskContext.jobTitleContext !== null;
};

/**
 * Helper function to check if a task context is complete
 * @param taskContext The task context to check
 * @returns True if the context has both CV ID and job context
 */
export const isTaskContextComplete = (taskContext: TaskContext): boolean => {
  return hasTaskContextCv(taskContext) && hasTaskContextJob(taskContext);
};
