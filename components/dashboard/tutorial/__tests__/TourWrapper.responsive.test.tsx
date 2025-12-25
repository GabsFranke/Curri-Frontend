/**
 * Unit tests for TourWrapper responsive configuration
 * **Validates: Requirements 8.4**
 * 
 * Updated to use @reactour/tour instead of react-joyride
 */

import { render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import TourWrapper from '../JoyrideWrapper';

// Mock useMediaQuery for different breakpoints
let mockUseMediaQuery: jest.Mock;

jest.mock('@mui/material', () => ({
  ...jest.requireActual('@mui/material'),
  useMediaQuery: (query: unknown) => mockUseMediaQuery(query),
}));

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
    mockUseMediaQuery = jest.fn();
  });

  describe('Mobile Configuration (< 600px)', () => {
    beforeEach(() => {
      mockUseMediaQuery.mockImplementation(() => {
        return true; // Mobile
      });
    });

    it('should use center position for tour steps on mobile', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour="onboarding" />
        </TestWrapper>
      );

      const tourProvider = container.querySelector('[data-testid="tour-provider"]');
      const steps = JSON.parse(tourProvider?.getAttribute('data-steps') || '[]') as Array<{ position: string }>;

      // All steps should use center position on mobile
      steps.forEach((step) => {
        expect(step.position).toBe('center');
      });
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
      mockUseMediaQuery.mockImplementation(() => false);
    });

    it('should use directional positions for tour steps on desktop', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour="onboarding" />
        </TestWrapper>
      );

      const tourProvider = container.querySelector('[data-testid="tour-provider"]');
      const steps = JSON.parse(tourProvider?.getAttribute('data-steps') || '[]');

      // Check positions match the onboarding tour
      expect(steps[0].position).toBe('right');
      expect(steps[1].position).toBe('left');
      expect(steps[2].position).toBe('center');
      expect(steps[3].position).toBe('right');
    });
  });

  describe('Tour Step Configuration', () => {
    beforeEach(() => {
      mockUseMediaQuery.mockReturnValue(false);
    });

    it('should configure onboarding tour with 4 steps', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour="onboarding" />
        </TestWrapper>
      );

      const tourProvider = container.querySelector('[data-testid="tour-provider"]');
      const steps = JSON.parse(tourProvider?.getAttribute('data-steps') || '[]');
      expect(steps).toHaveLength(4);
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
      expect(steps[3].selector).toContain('sidebar');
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
