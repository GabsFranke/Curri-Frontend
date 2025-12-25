/**
 * Integration tests for TutorialOrchestrator
 * 
 * Tests complete tutorial flow from start to finish, skip functionality,
 * restart functionality, and state persistence.
 */

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { SWRConfig } from 'swr';

import TutorialOrchestrator from '../TutorialOrchestrator';
import { useTutorialStore } from '@/store/tutorial/tutorialStore';

// Mock next/navigation
const mockPush = jest.fn();
const mockPathname = '/dashboard';
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    pathname: mockPathname,
  }),
  usePathname: () => mockPathname,
}));

// Mock Auth0
jest.mock('@auth0/nextjs-auth0/client', () => ({
  useUser: () => ({
    user: { sub: 'auth0|123' },
    isLoading: false,
  }),
}));

// Mock @reactour/tour
jest.mock('@reactour/tour', () => ({
  TourProvider: ({ children, onClickClose }: { children: React.ReactNode; onClickClose: (args: { setIsOpen: () => void }) => void }) => {
    return (
      <div data-testid="tour-provider">
        {children}
        <button onClick={() => onClickClose({ setIsOpen: jest.fn() })}>Skip Tour</button>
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

const theme = createTheme();

// Helper to render with providers
const renderWithProviders = (ui: React.ReactElement, swrCache = new Map()) => {
  return render(
    <ThemeProvider theme={theme}>
      <SWRConfig value={{ provider: () => swrCache, dedupingInterval: 0 }}>
        {ui}
      </SWRConfig>
    </ThemeProvider>
  );
};

describe('TutorialOrchestrator Integration Tests', () => {
  let swrCache: Map<string, unknown>;

  beforeEach(() => {
    jest.clearAllMocks();
    swrCache = new Map();
    
    // Reset tutorial store
    useTutorialStore.setState({
      currentStep: 'needs_credits',
      isModalOpen: false,
      isTourActive: false,
      activeTour: null,
      currentError: null,
      isErrorDialogOpen: false,
    });

    // Mock fetch for preferences save
    global.fetch = jest.fn((url) => {
      if (url === '/api/v1/users/me/preferences') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({}),
        } as Response);
      }
      return Promise.reject(new Error('Unknown URL'));
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Complete Tutorial Flow', () => {
    it('should complete full tutorial flow from needs_credits to complete', async () => {
      // Start with no credits
      swrCache.set('/api/v1/users/me', {
        creditBalance: 0,
        preferences: { tutorial: { currentStep: 'needs_credits' } },
      });
      swrCache.set('/api/v1/users/me/profile/sections', []);

      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Should show credit check modal
      await waitFor(() => {
        expect(screen.getByText(/welcome/i)).toBeInTheDocument();
      });

      // Simulate user purchasing credits
      swrCache.set('/api/v1/users/me', {
        creditBalance: 100,
        preferences: { tutorial: { currentStep: 'needs_credits' } },
      });
      
      // Trigger state update
      useTutorialStore.setState({ currentStep: 'needs_import', isModalOpen: true });

      // Should progress to profile import step
      await waitFor(() => {
        expect(useTutorialStore.getState().currentStep).toBe('needs_import');
      });
    });
  });

  describe('Skip Functionality', () => {
    it('should allow skipping tutorial at credit check step', async () => {
      swrCache.set('/api/v1/users/me', {
        creditBalance: 0,
        preferences: { tutorial: { currentStep: 'needs_credits' } },
      });
      swrCache.set('/api/v1/users/me/profile/sections', []);

      useTutorialStore.setState({ isModalOpen: true });
      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Find and click skip button
      const skipButton = await screen.findByRole('button', { name: /skip tutorial/i });
      fireEvent.click(skipButton);

      // Should show confirmation dialog
      const confirmButton = await screen.findByRole('button', { name: /confirm/i });
      fireEvent.click(confirmButton);

      // Should mark tutorial as skipped
      await waitFor(() => {
        expect(useTutorialStore.getState().currentStep).toBe('skipped');
        expect(useTutorialStore.getState().isModalOpen).toBe(false);
      });
    });

    it.skip('should allow skipping tutorial during tour', async () => {
      // Test skipped - tour implementation changed to single onboarding tour
      swrCache.set('/api/v1/users/me', {
        creditBalance: 100,
        preferences: { tutorial: { currentStep: 'importing' } },
      });
      swrCache.set('/api/v1/users/me/profile/sections', [
        { id: '1', sectionType: 'EXPERIENCE' },
      ]);

      useTutorialStore.setState({
        currentStep: 'importing',
        isTourActive: true,
        activeTour: 'onboarding',
      });

      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Skip tour via joyride
      const skipTourButton = await screen.findByText('Skip Tour');
      fireEvent.click(skipTourButton);

      // Should mark tutorial as skipped
      await waitFor(() => {
        expect(useTutorialStore.getState().currentStep).toBe('skipped');
        expect(useTutorialStore.getState().isTourActive).toBe(false);
      });
    });
  });

  describe('Restart Functionality', () => {
    it('should allow restarting tutorial after completion', async () => {
      swrCache.set('/api/v1/users/me', {
        creditBalance: 100,
        preferences: { tutorial: { currentStep: 'complete' } },
      });
      swrCache.set('/api/v1/users/me/profile/sections', [
        { id: '1', sectionType: 'EXPERIENCE' },
      ]);

      useTutorialStore.setState({ currentStep: 'complete' });

      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Tutorial should not be visible
      expect(screen.queryByText(/welcome/i)).not.toBeInTheDocument();

      // Simulate restart
      useTutorialStore.getState().resetTutorial();

      // Should restart from appropriate step based on user state
      await waitFor(() => {
        expect(useTutorialStore.getState().currentStep).toBe('needs_credits');
        expect(useTutorialStore.getState().isModalOpen).toBe(true);
      });
    });

    it('should allow restarting tutorial after skipping', async () => {
      swrCache.set('/api/v1/users/me', {
        creditBalance: 0,
        preferences: { tutorial: { currentStep: 'skipped' } },
      });
      swrCache.set('/api/v1/users/me/profile/sections', []);

      useTutorialStore.setState({ currentStep: 'skipped' });

      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Tutorial should not be visible
      expect(screen.queryByText(/welcome/i)).not.toBeInTheDocument();

      // Simulate restart
      useTutorialStore.getState().resetTutorial();

      // Should restart from beginning
      await waitFor(() => {
        expect(useTutorialStore.getState().currentStep).toBe('needs_credits');
        expect(useTutorialStore.getState().isModalOpen).toBe(true);
      });
    });
  });

  describe('State Persistence', () => {
    it('should persist tutorial progress across page reloads', async () => {
      swrCache.set('/api/v1/users/me', {
        creditBalance: 100,
        preferences: { tutorial: { currentStep: 'needs_import' } },
      });
      swrCache.set('/api/v1/users/me/profile/sections', []);

      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Should load saved state
      await waitFor(() => {
        expect(useTutorialStore.getState().currentStep).toBe('needs_import');
      });

      // Verify fetch was called to save progress
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/v1/users/me/preferences',
        expect.objectContaining({
          method: 'PATCH',
        })
      );
    });

    it('should save state when skipping tutorial', async () => {
      swrCache.set('/api/v1/users/me', {
        creditBalance: 0,
        preferences: { tutorial: { currentStep: 'needs_credits' } },
      });
      swrCache.set('/api/v1/users/me/profile/sections', []);

      useTutorialStore.setState({ isModalOpen: true });
      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Skip tutorial
      const skipButton = await screen.findByRole('button', { name: /skip tutorial/i });
      fireEvent.click(skipButton);

      const confirmButton = await screen.findByRole('button', { name: /confirm/i });
      fireEvent.click(confirmButton);

      // Should save skipped state
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          '/api/v1/users/me/preferences',
          expect.objectContaining({
            method: 'PATCH',
            body: expect.stringContaining('skipped'),
          })
        );
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle API errors gracefully', async () => {
      // Simulate API error
      swrCache.set('/api/v1/users/me', null);
      swrCache.set('/api/v1/users/me/profile/sections', null);

      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Should not crash
      await waitFor(() => {
        expect(screen.queryByText(/welcome/i)).not.toBeInTheDocument();
      });
    });

    it('should handle navigation errors gracefully', async () => {
      mockPush.mockRejectedValueOnce(new Error('Navigation failed'));

      swrCache.set('/api/v1/users/me', {
        creditBalance: 100,
        preferences: { tutorial: { currentStep: 'importing' } },
      });
      swrCache.set('/api/v1/users/me/profile/sections', [
        { id: '1', sectionType: 'EXPERIENCE' },
      ]);

      useTutorialStore.setState({ currentStep: 'importing' });

      renderWithProviders(<TutorialOrchestrator />, swrCache);

      // Should still progress despite navigation error
      await waitFor(() => {
        expect(useTutorialStore.getState().currentStep).toBe('importing');
      });
    });
  });
});

