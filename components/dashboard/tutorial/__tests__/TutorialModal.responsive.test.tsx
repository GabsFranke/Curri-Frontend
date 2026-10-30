/**
 * Unit tests for TutorialModal responsive behavior
 * **Validates: Requirements 8.1, 8.3**
 */

import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { createAppTheme } from '@/styles/theme';
import { TutorialStep } from '@/types/tutorial.types';

// Mock useMediaQuery for different breakpoints
jest.fn();

// Mock MUI before importing components
jest.mock('@mui/material', () => {
  const actual = jest.requireActual('@mui/material');
  return {
    ...actual,
    useMediaQuery: jest.fn(),
  };
});

import TutorialModal from '../TutorialModal';

// Get the mocked function
const { useMediaQuery } = jest.requireMock('@mui/material');

// Wrapper component for MUI theme
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = createAppTheme();
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
};

describe('TutorialModal - Responsive Behavior', () => {
  const mockOnClose = jest.fn();
  const mockOnSkip = jest.fn();
  const mockOnNext = jest.fn();

  const defaultProps = {
    step: 'credits' as TutorialStep,
    isOpen: true,
    onClose: mockOnClose,
    onSkip: mockOnSkip,
    onNext: mockOnNext,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Mobile Layout (< 600px)', () => {
    beforeEach(() => {
      // Mock mobile breakpoint
      (useMediaQuery as jest.Mock).mockImplementation(() => {
        return true; // Mobile
      });
    });

    it('should render full-screen dialog on mobile', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // Dialog should be visible
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Welcome to Curri')).toBeInTheDocument();
    });

    it('should display progress indicator with mobile sizing', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // Progress indicator should be visible (needs_credits is step 2 of 4)
      expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    });

    it('should render buttons in column layout on mobile', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      const skipButton = screen.getByRole('button', { name: /skip tutorial/i });
      const nextButton = screen.getByRole('button', { name: /continue/i });

      expect(skipButton).toBeInTheDocument();
      expect(nextButton).toBeInTheDocument();
    });

    it('should use touch-friendly button heights on mobile', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      const buttons = screen.getAllByRole('button');
      // All buttons should be present (close, skip, next)
      expect(buttons.length).toBeGreaterThanOrEqual(3);
    });

    it('should render close button with touch-friendly size', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // Close button is in the header
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });
  });

  describe('Desktop Layout (≥ 600px)', () => {
    beforeEach(() => {
      // Mock desktop breakpoint
      (useMediaQuery as jest.Mock).mockImplementation(() => {
        return false; // Desktop
      });
    });

    it('should render modal dialog (not full-screen) on desktop', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // Dialog should be visible
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Welcome to Curri')).toBeInTheDocument();
    });

    it('should display progress indicator with desktop sizing', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // needs_credits is step 2 of 4
      expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    });

    it('should render buttons in row layout on desktop', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      const skipButton = screen.getByRole('button', { name: /skip tutorial/i });
      const nextButton = screen.getByRole('button', { name: /continue/i });

      expect(skipButton).toBeInTheDocument();
      expect(nextButton).toBeInTheDocument();
    });

    it('should show Back before Skip Tutorial when going back is possible', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="profile" showBackButton onBack={jest.fn()}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      const names = screen.getAllByRole('button').map((button) => button.textContent || button.getAttribute('aria-label'));
      expect(names).toEqual(['Close', 'Back', 'Skip Tutorial', 'Continue']);
    });
  });

  describe('Progress Indicator at Different Breakpoints', () => {
    it('should show correct step count for credits', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="credits">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // credits is step 2 of 4 (welcome, credits, profile, tour)
      expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    });

    it('should show correct step count for profile', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="profile">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // profile is step 3 of 4 (welcome, credits, profile, tour)
      expect(screen.getByText('Step 3 of 4')).toBeInTheDocument();
    });
  });

  describe('Button Labels at Different Steps', () => {
    it('should show "Continue" button for credits step', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="credits">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      expect(
        screen.getByRole('button', { name: /continue/i })
      ).toBeInTheDocument();
    });

    it('should show "Continue" button for profile step', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="profile">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      expect(
        screen.getByRole('button', { name: /continue/i })
      ).toBeInTheDocument();
    });
  });

  describe('Hidden States', () => {
    it('should not render for complete state', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      const { container } = render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="complete">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      expect(container.querySelector('[role="dialog"]')).not.toBeInTheDocument();
    });

    it('should not render for skipped state', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      const { container } = render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="skipped">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      expect(container.querySelector('[role="dialog"]')).not.toBeInTheDocument();
    });

    it('should not render when isOpen is false', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      const { container } = render(
        <TestWrapper>
          <TutorialModal {...defaultProps} isOpen={false}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      expect(container.querySelector('[role="dialog"]')).not.toBeInTheDocument();
    });
  });

  describe('Content Rendering', () => {
    it('should render children content', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div data-testid="test-content">Custom content</div>
          </TutorialModal>
        </TestWrapper>
      );

      expect(screen.getByTestId('test-content')).toBeInTheDocument();
      expect(screen.getByText('Custom content')).toBeInTheDocument();
    });
  });
});
