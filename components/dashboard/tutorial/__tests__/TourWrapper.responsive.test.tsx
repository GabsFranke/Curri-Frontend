/**
 * Unit tests for TourWrapper responsive configuration
 * **Validates: Requirements 8.4**
 * 
 * Updated to use @reactour/tour instead of react-joyride
 */

import { render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';

// Mock useMediaQuery for different breakpoints
const _mockUseMediaQuery = jest.fn();

jest.mock('@mui/material', () => {
  const actual = jest.requireActual('@mui/material');
  return {
    ...actual,
    useMediaQuery: jest.fn(),
  };
});

import TourWrapper from '../JoyrideWrapper';

// Get the mocked function
const { useMediaQuery } = jest.requireMock('@mui/material');

// Mock @reactour/tour
jest.mock('@reactour/tour', () => ({
  TourProvider: ({ children, steps }: { children: React.ReactNode; steps: unknown[] }) => (
    <div data-testid="tour-provider" data-steps={JSON.stringify(steps)}>
      {children}
    </div>
  ),
  useTour: () => ({
    setIsOpen: jest.fn(),
    currentStep: 0,
    steps: [],
    setCurrentStep: jest.fn(),
  }),
}));

// Wrapper component for MUI theme
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = createTheme();
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
};

describe('TourWrapper - Responsive Configuration', () => {
  const mockOnComplete = jest.fn();
  const mockOnSkip = jest.fn();

  const defaultProps = {
    tour: 'onboarding' as const,
    isActive: true,
    onComplete: mockOnComplete,
    onSkip: mockOnSkip,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useMediaQuery as jest.Mock).mockImplementation(() => false);
  });

  describe('Mobile Configuration (< 600px)', () => {
    beforeEach(() => {
      (useMediaQuery as jest.Mock).mockImplementation(() => {
        return true; // Mobile
      });
    });

    it('should use appropriate positions for tour steps on mobile', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour="onboarding" />
        </TestWrapper>
      );

      const tourProvider = container.querySelector('[data-testid="tour-provider"]');
      const steps = JSON.parse(tourProvider?.getAttribute('data-steps') || '[]') as Array<{ position: string }>;

      // Mobile uses 'top' for navigation steps and 'center' for content
      expect(steps[0].position).toBe('top'); // Navigation
      expect(steps[1].position).toBe('center'); // Chat panel
      expect(steps[2].position).toBe('center'); // Main content
      expect(steps[3].position).toBe('top'); // Panel container
    });

    it('should render tour provider when active', () => {
      render(
        <TestWrapper>
          <TourWrapper {...defaultProps} />
        </TestWrapper>
      );

      expect(screen.getByTestId('tour-provider')).toBeInTheDocument();
    });
  });

  describe('Desktop Configuration (≥ 600px)', () => {
    beforeEach(() => {
      (useMediaQuery as jest.Mock).mockImplementation(() => false);
    });

    it('should configure tour with appropriate positions on desktop', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour="onboarding" />
        </TestWrapper>
      );

      const tourProvider = container.querySelector('[data-testid="tour-provider"]');
      const steps = JSON.parse(tourProvider?.getAttribute('data-steps') || '[]');

      // Check that steps have positions defined (some use functions which don't serialize)
      // Just verify the steps that use simple string positions
      expect(steps[1].position).toBe('left');
      expect(steps[2].position).toBe('center');
      expect(steps[4].position).toBe('right');
      expect(steps[5].position).toBe('right');
    });
  });

  describe('Tour Step Configuration', () => {
    beforeEach(() => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);
    });

    // The Style Editor step went away (a CV's style is its workspace's Design tab), and
    // the CV Generator step with its panel (New CV is a page, linked from the nav).
    it('should configure onboarding tour with 6 steps', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour="onboarding" />
        </TestWrapper>
      );

      const tourProvider = container.querySelector('[data-testid="tour-provider"]');
      const steps = JSON.parse(tourProvider?.getAttribute('data-steps') || '[]');
      expect(steps).toHaveLength(6);
    });

    it('should target correct elements in onboarding tour', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour="onboarding" />
        </TestWrapper>
      );

      const tourProvider = container.querySelector('[data-testid="tour-provider"]');
      const steps = JSON.parse(tourProvider?.getAttribute('data-steps') || '[]') as Array<{ selector: string }>;

      expect(steps[0].selector).toContain('sidebar');
      expect(steps[1].selector).toBe('.chat-panel');
      expect(steps[2].selector).toBe('.main-content-area');
      expect(steps[3].selector).toBe('.panel-button-strip');
      expect(steps[4].selector).toBe('[data-panel-button="cv-lists"]');
      expect(steps[5].selector).toBe('[data-panel-button="cv-templates"]');
    });
  });

  describe('Inactive State', () => {
    it('should not render when isActive is false', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} isActive={false} />
        </TestWrapper>
      );

      expect(container.querySelector('[data-testid="tour-provider"]')).not.toBeInTheDocument();
    });

    it('should not render when tour is null', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour={null} />
        </TestWrapper>
      );

      expect(container.querySelector('[data-testid="tour-provider"]')).not.toBeInTheDocument();
    });
  });
});
