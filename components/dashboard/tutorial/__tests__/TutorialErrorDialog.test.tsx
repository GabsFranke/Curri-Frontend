/**
 * Unit tests for TutorialErrorDialog component
 * **Validates: Requirements 10.1**
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { TutorialErrorDialog } from '../TutorialErrorDialog';
import { TutorialError } from '@/types/tutorial.types';
import { ThemeProvider, createTheme } from '@mui/material/styles';

// Wrapper component for MUI theme
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = createTheme();
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
};

describe('TutorialErrorDialog', () => {
  const mockOnClose = jest.fn();
  const mockOnRetry = jest.fn();
  const mockOnSkip = jest.fn();
  const mockOnContactSupport = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Error Display', () => {
    it('should display upload error with correct title', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'File size exceeds limit',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      expect(screen.getByText('Upload Failed')).toBeInTheDocument();
      expect(screen.getByText('File size exceeds limit')).toBeInTheDocument();
    });

    it('should display import error with correct title', () => {
      const error: TutorialError = {
        type: 'import_failed',
        message: 'Failed to parse file',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      expect(screen.getByText('Import Failed')).toBeInTheDocument();
    });

    it('should display navigation error with correct title', () => {
      const error: TutorialError = {
        type: 'navigation_failed',
        message: 'Could not navigate',
        retryable: false,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      expect(screen.getByText('Navigation Error')).toBeInTheDocument();
    });

    it('should display API error with correct title', () => {
      const error: TutorialError = {
        type: 'api_error',
        message: 'Network error',
        retryable: false,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      expect(screen.getByText('Connection Issue')).toBeInTheDocument();
    });
  });

  describe('Retry Button', () => {
    it('should show retry button for retryable errors', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
            onRetry={mockOnRetry}
          />
        </TestWrapper>
      );

      const retryButton = screen.getByRole('button', { name: /retry/i });
      expect(retryButton).toBeInTheDocument();
    });

    it('should not show retry button for non-retryable errors', () => {
      const error: TutorialError = {
        type: 'api_error',
        message: 'API error',
        retryable: false,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
            onRetry={mockOnRetry}
          />
        </TestWrapper>
      );

      const retryButton = screen.queryByRole('button', { name: /retry/i });
      expect(retryButton).not.toBeInTheDocument();
    });

    it('should call onRetry when retry button is clicked', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
            onRetry={mockOnRetry}
          />
        </TestWrapper>
      );

      const retryButton = screen.getByRole('button', { name: /retry/i });
      fireEvent.click(retryButton);

      expect(mockOnRetry).toHaveBeenCalledTimes(1);
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Skip/Continue Button', () => {
    it('should show "Skip This Step" for retryable errors', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
            onSkip={mockOnSkip}
          />
        </TestWrapper>
      );

      expect(
        screen.getByRole('button', { name: /skip this step/i })
      ).toBeInTheDocument();
    });

    it('should show "Continue" for non-retryable errors', () => {
      const error: TutorialError = {
        type: 'api_error',
        message: 'API error',
        retryable: false,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
            onSkip={mockOnSkip}
          />
        </TestWrapper>
      );

      expect(
        screen.getByRole('button', { name: /continue/i })
      ).toBeInTheDocument();
    });

    it('should call onSkip when skip button is clicked', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
            onSkip={mockOnSkip}
          />
        </TestWrapper>
      );

      const skipButton = screen.getByRole('button', {
        name: /skip this step/i,
      });
      fireEvent.click(skipButton);

      expect(mockOnSkip).toHaveBeenCalledTimes(1);
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Contact Support Button', () => {
    it('should always show contact support button', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
            onContactSupport={mockOnContactSupport}
          />
        </TestWrapper>
      );

      expect(
        screen.getByRole('button', { name: /contact support/i })
      ).toBeInTheDocument();
    });

    it('should call onContactSupport when clicked', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
            onContactSupport={mockOnContactSupport}
          />
        </TestWrapper>
      );

      const supportButton = screen.getByRole('button', {
        name: /contact support/i,
      });
      fireEvent.click(supportButton);

      expect(mockOnContactSupport).toHaveBeenCalledTimes(1);
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Close Button', () => {
    it('should show close button', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      const closeButton = screen.getByRole('button', { name: /close/i });
      expect(closeButton).toBeInTheDocument();
    });

    it('should call onClose when close button is clicked', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      const closeButton = screen.getByRole('button', { name: /close/i });
      fireEvent.click(closeButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Non-retryable Error Message', () => {
    it('should show continuation message for non-retryable errors', () => {
      const error: TutorialError = {
        type: 'api_error',
        message: 'API error',
        retryable: false,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      expect(
        screen.getByText(/you can continue with the tutorial/i)
      ).toBeInTheDocument();
    });

    it('should not show continuation message for retryable errors', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      expect(
        screen.queryByText(/you can continue with the tutorial/i)
      ).not.toBeInTheDocument();
    });
  });

  describe('Dialog Visibility', () => {
    it('should not render when open is false', () => {
      const error: TutorialError = {
        type: 'upload_failed',
        message: 'Upload failed',
        retryable: true,
      };

      const { container } = render(
        <TestWrapper>
          <TutorialErrorDialog
            open={false}
            error={error}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      // Dialog should not be visible
      expect(container.querySelector('[role="dialog"]')).not.toBeInTheDocument();
    });

    it('should not render when error is null', () => {
      const { container } = render(
        <TestWrapper>
          <TutorialErrorDialog
            open={true}
            error={null}
            onClose={mockOnClose}
          />
        </TestWrapper>
      );

      expect(container.querySelector('[role="dialog"]')).not.toBeInTheDocument();
    });
  });
});
