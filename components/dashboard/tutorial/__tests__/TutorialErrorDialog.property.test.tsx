/**
 * Property-based tests for tutorial error dialog
 * 
 * Feature: interactive-onboarding-tutorial, Property 10: Support Option on Errors
 * **Validates: Requirements 10.5**
 */

import * as fc from 'fast-check';
import { render, screen } from '@testing-library/react';
import { TutorialErrorDialog } from '../TutorialErrorDialog';
import { TutorialError } from '@/types/tutorial.types';
import { ThemeProvider, createTheme } from '@mui/material/styles';

// Wrapper component for MUI theme
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = createTheme();
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
};

describe('TutorialErrorDialog Property Tests', () => {
  /**
   * Property 10: Support Option on Errors
   * For any error dialog displayed to the user, a "Contact Support" option should be available.
   */
  it('Property 10: should always display Contact Support button for any error', () => {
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
        (errorType, message, retryable) => {
          // Create error object
          const error: TutorialError = {
            type: errorType,
            message: message,
            retryable: retryable,
          };

          // Mock handlers
          const mockOnClose = jest.fn();
          const mockOnRetry = jest.fn();
          const mockOnSkip = jest.fn();
          const mockOnContactSupport = jest.fn();

          // Render dialog
          const { unmount } = render(
            <TestWrapper>
              <TutorialErrorDialog
                open={true}
                error={error}
                onClose={mockOnClose}
                onRetry={mockOnRetry}
                onSkip={mockOnSkip}
                onContactSupport={mockOnContactSupport}
              />
            </TestWrapper>
          );

          // Verify Contact Support button is always present
          const supportButton = screen.getByRole('button', {
            name: /contact support/i,
          });
          expect(supportButton).toBeInTheDocument();

          // Cleanup
          unmount();
        }
      ),
      { numRuns: 100 } // Run 100 iterations as per design requirements
    );
  });

  /**
   * Additional property: Contact Support button should be functional
   */
  it('should call onContactSupport handler when Contact Support is clicked', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<TutorialError['type']>(
          'upload_failed',
          'import_failed',
          'navigation_failed',
          'api_error'
        ),
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.boolean(),
        (errorType, message, retryable) => {
          const error: TutorialError = {
            type: errorType,
            message: message,
            retryable: retryable,
          };

          const mockOnClose = jest.fn();
          const mockOnContactSupport = jest.fn();

          const { unmount } = render(
            <TestWrapper>
              <TutorialErrorDialog
                open={true}
                error={error}
                onClose={mockOnClose}
                onContactSupport={mockOnContactSupport}
              />
            </TestWrapper>
          );

          // Click Contact Support button
          const supportButton = screen.getByRole('button', {
            name: /contact support/i,
          });
          supportButton.click();

          // Verify handler was called
          expect(mockOnContactSupport).toHaveBeenCalledTimes(1);

          // Cleanup
          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Additional property: Retry button should only appear for retryable errors
   */
  it('should show Retry button only for retryable errors', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<TutorialError['type']>(
          'upload_failed',
          'import_failed',
          'navigation_failed',
          'api_error'
        ),
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.boolean(),
        (errorType, message, retryable) => {
          const error: TutorialError = {
            type: errorType,
            message: message,
            retryable: retryable,
          };

          const mockOnClose = jest.fn();
          const mockOnRetry = jest.fn();

          const { unmount } = render(
            <TestWrapper>
              <TutorialErrorDialog
                open={true}
                error={error}
                onClose={mockOnClose}
                onRetry={mockOnRetry}
              />
            </TestWrapper>
          );

          // Check for Retry button
          const retryButton = screen.queryByRole('button', {
            name: /retry/i,
          });

          if (retryable) {
            // Should have Retry button for retryable errors
            expect(retryButton).toBeInTheDocument();
          } else {
            // Should not have Retry button for non-retryable errors
            expect(retryButton).not.toBeInTheDocument();
          }

          // Cleanup
          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Additional property: Skip/Continue button should always be present
   */
  it('should always show Skip or Continue button', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<TutorialError['type']>(
          'upload_failed',
          'import_failed',
          'navigation_failed',
          'api_error'
        ),
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.boolean(),
        (errorType, message, retryable) => {
          const error: TutorialError = {
            type: errorType,
            message: message,
            retryable: retryable,
          };

          const mockOnClose = jest.fn();
          const mockOnSkip = jest.fn();

          const { unmount } = render(
            <TestWrapper>
              <TutorialErrorDialog
                open={true}
                error={error}
                onClose={mockOnClose}
                onSkip={mockOnSkip}
              />
            </TestWrapper>
          );

          // Should have either Skip or Continue button
          const skipButton = screen.queryByRole('button', {
            name: /skip this step/i,
          });
          const continueButton = screen.queryByRole('button', {
            name: /continue/i,
          });

          // At least one should be present
          expect(skipButton || continueButton).toBeTruthy();

          // Cleanup
          unmount();
        }
      ),
      { numRuns: 100 }
    );
  });
});
