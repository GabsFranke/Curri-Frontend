/**
 * Unit tests for TourWrapper responsive configuration
 * **Validates: Requirements 8.4**
 * 
 * Updated to use @reactour/tour instead of react-joyride
 */

import { act, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { createAppTheme } from '@/styles/theme';
import { useUiStore } from '@/store/uiStore';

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

// The steps as given to the provider, with their functions (the JSON in the markup drops them)
let mockSteps: Array<{ selector: string; content: string; position: unknown; action?: () => void; resizeObservables?: string[] }> = [];

// Mock @reactour/tour
jest.mock('@reactour/tour', () => ({
  TourProvider: ({ children, steps }: { children: React.ReactNode; steps: typeof mockSteps }) => {
    mockSteps = steps;
    return (
      <div data-testid="tour-provider" data-steps={JSON.stringify(steps)}>
        {children}
      </div>
    );
  },
  useTour: () => ({
    setIsOpen: jest.fn(),
    currentStep: 0,
    steps: [],
    setCurrentStep: jest.fn(),
  }),
}));

// Wrapper component for MUI theme
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = createAppTheme();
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
    mockSteps = [];
    useUiStore.setState({ isChatDrawerOpen: false });
    (useMediaQuery as jest.Mock).mockImplementation(() => false);
  });

  describe('Phone Configuration (< 900px)', () => {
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

      // Mobile uses 'top' for the bottom nav, 'bottom' for the top bar's Chat button and 'center' for content
      expect(steps[0].position).toBe('top'); // Navigation
      expect(steps[1].position).toBe('bottom'); // Chat button
      expect(steps[2].position).toBe('center'); // Main content
    });

    it('should point step 2 at the Chat button and leave the chat closed', () => {
      render(
        <TestWrapper>
          <TourWrapper {...defaultProps} />
        </TestWrapper>
      );

      expect(mockSteps[1].selector).toBe('#curri-chat-toggle');
      expect(mockSteps[1].action).toBeUndefined();
      expect(mockSteps[1].content).toContain('Chat button');
      expect(useUiStore.getState().isChatDrawerOpen).toBe(false);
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

  describe('Desktop Configuration (>= 900px)', () => {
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
    });

    it('should open the chat when the tour reaches step 2, and watch the panel resize', () => {
      render(
        <TestWrapper>
          <TourWrapper {...defaultProps} />
        </TestWrapper>
      );

      expect(mockSteps[1].selector).toBe('.chat-panel');
      expect(mockSteps[1].resizeObservables).toEqual(['.chat-panel']);
      // Nothing opens until the tour runs the step's action
      expect(useUiStore.getState().isChatDrawerOpen).toBe(false);

      act(() => mockSteps[1].action?.());

      expect(useUiStore.getState().isChatDrawerOpen).toBe(true);
    });

    it('should leave the chat open when the action runs again', () => {
      render(
        <TestWrapper>
          <TourWrapper {...defaultProps} />
        </TestWrapper>
      );

      act(() => mockSteps[1].action?.());
      act(() => mockSteps[1].action?.());

      expect(useUiStore.getState().isChatDrawerOpen).toBe(true);
    });
  });

  describe('Tour Step Configuration', () => {
    beforeEach(() => {
      (useMediaQuery as jest.Mock).mockReturnValue(false);
    });

    // The side panel steps went away with the panels: a CV's style is its workspace's
    // Design tab, New CV is a page, and CVs and Templates are galleries in the nav.
    it('should configure onboarding tour with 3 steps', () => {
      const { container } = render(
        <TestWrapper>
          <TourWrapper {...defaultProps} tour="onboarding" />
        </TestWrapper>
      );

      const tourProvider = container.querySelector('[data-testid="tour-provider"]');
      const steps = JSON.parse(tourProvider?.getAttribute('data-steps') || '[]');
      expect(steps).toHaveLength(3);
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
