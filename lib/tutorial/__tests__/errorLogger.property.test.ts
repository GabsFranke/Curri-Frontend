/**
 * Property-based tests for tutorial error logging
 * 
 * Feature: interactive-onboarding-tutorial, Property 9: Error Logging
 * **Validates: Requirements 10.4**
 */

import * as fc from 'fast-check';
import { tutorialErrorLogger, createTutorialError } from '../errorLogger';
import { TutorialError } from '@/types/tutorial.types';

describe('Error Logging Property Tests', () => {
  beforeEach(() => {
    // Clear logs before each test
    tutorialErrorLogger.clearLogs();
    // Clear console mocks
    jest.clearAllMocks();
  });

  /**
   * Property 9: Error Logging
   * For any error that occurs during the tutorial (upload, import, navigation, API),
   * the error should be logged with relevant context for debugging.
   */
  it('Property 9: should log all tutorial errors with context', () => {
    // Spy on console.error to verify logging
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

    fc.assert(
      fc.property(
        // Generate random error types
        fc.constantFrom<TutorialError['type']>(
          'upload_failed',
          'import_failed',
          'navigation_failed',
          'api_error'
        ),
        // Generate random error messages
        fc.string({ minLength: 1, maxLength: 200 }),
        // Generate random retryable flag
        fc.boolean(),
        // Generate random context
        fc.option(
          fc.dictionary(
            fc.string({ minLength: 1, maxLength: 20 }),
            fc.oneof(
              fc.string(),
              fc.integer(),
              fc.boolean(),
              fc.constant(null)
            )
          ),
          { nil: undefined }
        ),
        // Generate random userId
        fc.option(fc.uuid(), { nil: undefined }),
        (errorType, message, retryable, context, userId) => {
          // Clear logs for this iteration
          tutorialErrorLogger.clearLogs();
          consoleErrorSpy.mockClear();

          // Create and log error
          const error = createTutorialError(
            errorType,
            message,
            retryable,
            context,
            userId
          );

          // Get logged errors
          const logs = tutorialErrorLogger.getLogs();

          // Verify error was logged
          expect(logs.length).toBe(1);

          // Verify logged error has correct structure
          const logEntry = logs[0];
          expect(logEntry.error).toEqual(error);
          expect(logEntry.error.type).toBe(errorType);
          expect(logEntry.error.message).toBe(message);
          expect(logEntry.error.retryable).toBe(retryable);
          expect(logEntry.context).toEqual(context);
          expect(logEntry.userId).toBe(userId);
          expect(logEntry.timestamp).toBeInstanceOf(Date);

          // Verify console.error was called
          expect(consoleErrorSpy).toHaveBeenCalledWith(
            '[Tutorial Error]',
            expect.objectContaining({
              type: errorType,
              message: message,
              retryable: retryable,
              context: context,
              userId: userId,
              timestamp: expect.any(String),
            })
          );
        }
      ),
      { numRuns: 100 } // Run 100 iterations as per design requirements
    );

    consoleErrorSpy.mockRestore();
  });

  /**
   * Additional property: Error logs should accumulate
   */
  it('should accumulate multiple error logs', () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

    fc.assert(
      fc.property(
        // Generate array of errors
        fc.array(
          fc.record({
            type: fc.constantFrom<TutorialError['type']>(
              'upload_failed',
              'import_failed',
              'navigation_failed',
              'api_error'
            ),
            message: fc.string({ minLength: 1, maxLength: 100 }),
            retryable: fc.boolean(),
          }),
          { minLength: 1, maxLength: 10 }
        ),
        (errors) => {
          // Clear logs for this iteration
          tutorialErrorLogger.clearLogs();

          // Log all errors
          errors.forEach((err) => {
            createTutorialError(err.type, err.message, err.retryable);
          });

          // Verify all errors were logged
          const logs = tutorialErrorLogger.getLogs();
          expect(logs.length).toBe(errors.length);

          // Verify each error is in the logs
          errors.forEach((err, index) => {
            expect(logs[index].error.type).toBe(err.type);
            expect(logs[index].error.message).toBe(err.message);
            expect(logs[index].error.retryable).toBe(err.retryable);
          });
        }
      ),
      { numRuns: 100 }
    );

    consoleErrorSpy.mockRestore();
  });

  /**
   * Additional property: Timestamps should be in chronological order
   */
  it('should log errors with chronologically ordered timestamps', () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            type: fc.constantFrom<TutorialError['type']>(
              'upload_failed',
              'import_failed',
              'navigation_failed',
              'api_error'
            ),
            message: fc.string({ minLength: 1, maxLength: 100 }),
            retryable: fc.boolean(),
          }),
          { minLength: 2, maxLength: 5 }
        ),
        (errors) => {
          // Clear logs for this iteration
          tutorialErrorLogger.clearLogs();

          // Log all errors with small delays to ensure different timestamps
          errors.forEach((err) => {
            createTutorialError(err.type, err.message, err.retryable);
          });

          // Get logs
          const logs = tutorialErrorLogger.getLogs();

          // Verify timestamps are in chronological order
          for (let i = 1; i < logs.length; i++) {
            expect(logs[i].timestamp.getTime()).toBeGreaterThanOrEqual(
              logs[i - 1].timestamp.getTime()
            );
          }
        }
      ),
      { numRuns: 100 }
    );

    consoleErrorSpy.mockRestore();
  });
});
