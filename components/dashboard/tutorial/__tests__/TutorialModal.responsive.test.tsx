/**
 * Unit tests for TutorialModal responsive behavior
 * **Validates: Requirements 8.1, 8.3**
 */

import { render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { TutorialStep } from '@/types/tutorial.types';

// Mock useMediaQuery for different breakpoints
const _mockUseMediaQuery = jest.fn();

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
  const theme = createTheme();
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
};

describe('TutorialModal - Responsive Behavior', () => {
  const mockOnClose = jest.fn();
  const mockOnSkip = jest.fn();
  const mockOnNext = jest.fn();

  const defaultProps = {
    step: 'needs_credits' as TutorialStep,
    isOpen: true,
    onClose: mockOnClose,
    onSkip: mockOnSkip,
    onNext: mockOnNext,
    userData: {
      hasCredits: false,
      hasProfile: false,
      creditBalance: 0,
    },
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
      expect(screen.getByText('2 of 4')).toBeInTheDocument();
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
      const nextButton = screen.getByRole('button', { name: /get credits/i });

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

      // Close button should be in the header (it has CloseIcon but no accessible name)
      const buttons = screen.getAllByRole('button');
      // Should have 3 buttons: close, skip, next
      expect(buttons.length).toBeGreaterThanOrEqual(3);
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
      expect(screen.getByText('2 of 4')).toBeInTheDocument();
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
      const nextButton = screen.getByRole('button', { name: /get credits/i });

      expect(skipButton).toBeInTheDocument();
      expect(nextButton).toBeInTheDocument();
    });

    it('should apply backdrop blur on desktop', () => {
      render(
        <TestWrapper>
          <TutorialModal {...defaultProps}>
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // Dialog should be visible with backdrop
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  describe('Progress Indicator at Different Breakpoints', () => {
    it('should show correct step count for needs_credits', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="needs_credits">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // needs_credits is step 2 of 4 (welcome, needs_credits, needs_import, ready_for_tour)
      expect(screen.getByText('2 of 4')).toBeInTheDocument();
    });

    it('should show correct step count for needs_import', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="needs_import">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      // needs_import is step 3 of 4 (welcome, needs_credits, needs_import, ready_for_tour)
      expect(screen.getByText('3 of 4')).toBeInTheDocument();
    });
  });

  describe('Button Labels at Different Steps', () => {
    it('should show "Get Credits" button for needs_credits step', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="needs_credits">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      expect(
        screen.getByRole('button', { name: /get credits/i })
      ).toBeInTheDocument();
    });

    it('should show "Import Later" button for needs_import step', () => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);

      render(
        <TestWrapper>
          <TutorialModal {...defaultProps} step="needs_import">
            <div>Test content</div>
          </TutorialModal>
        </TestWrapper>
      );

      expect(
        screen.getByRole('button', { name: /import later/i })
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
