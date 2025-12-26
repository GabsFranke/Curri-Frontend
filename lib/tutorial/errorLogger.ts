/**
 * Tutorial error logging utility
 * Logs errors for debugging and analytics
 */

import { TutorialError } from '@/types/tutorial.types';

export interface ErrorLogEntry {
  timestamp: Date;
  error: TutorialError;
  context?: Record<string, unknown>;
  userId?: string;
}

class TutorialErrorLogger {
  private logs: ErrorLogEntry[] = [];

  /**
   * Log an error with context
   */
  logError(
    error: TutorialError,
    context?: Record<string, unknown>,
    userId?: string
  ): void {
    const entry: ErrorLogEntry = {
      timestamp: new Date(),
      error,
      context,
      userId,
    };

    this.logs.push(entry);

    // Log to console for debugging
    console.error('[Tutorial Error]', {
      type: error.type,
      message: error.message,
      retryable: error.retryable,
      context,
      userId,
      timestamp: entry.timestamp.toISOString(),
    });

    // Send to analytics/monitoring service if available
    this.sendToAnalytics(entry);
  }

  /**
   * Get all logged errors
   */
  getLogs(): ErrorLogEntry[] {
    return [...this.logs];
  }

  /**
   * Clear all logs
   */
  clearLogs(): void {
    this.logs = [];
  }

  /**
   * Send error to analytics service
   */
  private sendToAnalytics(entry: ErrorLogEntry): void {
    // TODO: Integrate with analytics service (e.g., Sentry, LogRocket)
    // For now, we just log to console
    if (typeof window !== 'undefined' && (window as Window & { analytics?: unknown }).analytics) {
      try {
        const analytics = (window as Window & { analytics?: { track: (event: string, data: Record<string, unknown>) => void } }).analytics;
        analytics?.track('Tutorial Error', {
          errorType: entry.error.type,
          errorMessage: entry.error.message,
          retryable: entry.error.retryable,
          context: entry.context,
          timestamp: entry.timestamp.toISOString(),
        });
      } catch (err) {
        console.error('Failed to send error to analytics:', err);
      }
    }
  }
}

// Singleton instance
export const tutorialErrorLogger = new TutorialErrorLogger();

/**
 * Helper function to create and log tutorial errors
 */
export function createTutorialError(
  type: TutorialError['type'],
  message: string,
  retryable: boolean,
  context?: Record<string, unknown>,
  userId?: string
): TutorialError {
  const error: TutorialError = {
    type,
    message,
    retryable,
  };

  tutorialErrorLogger.logError(error, context, userId);

  return error;
}
