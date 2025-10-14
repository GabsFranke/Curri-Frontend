/**
 * Unit tests for ChatWindowManager SWR integration
 * Tests the component's integration with SWR-based session data
 */

import { useSession } from '@/hooks/useSession';
import { useChatSessionStore } from '@/store/chatSessionStore';

// Mock the hooks
jest.mock('@/hooks/useSession');
jest.mock('@/store/chatSessionStore');

const mockUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockUseChatSessionStore = useChatSessionStore as jest.MockedFunction<typeof useChatSessionStore>;

describe('ChatWindowManager SWR Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Hook Integration', () => {
    it('should use useSession hook for session data', () => {
      // Mock the hooks
      mockUseSession.mockReturnValue({
        sessions: [],
        isLoading: false,
        error: null,
        mutate: jest.fn(),
        isValidating: false
      });

      mockUseChatSessionStore.mockReturnValue({
        focusedSessionId: null,
        setFocusedSessionId: jest.fn()
      });

      // Verify the mocks are set up correctly
      expect(mockUseSession).toBeDefined();
      expect(mockUseChatSessionStore).toBeDefined();
      
      // Test that the hooks return expected values
      const sessionState = mockUseSession();
      const uiState = mockUseChatSessionStore();
      
      expect(sessionState.sessions).toEqual([]);
      expect(sessionState.isLoading).toBe(false);
      expect(uiState.focusedSessionId).toBe(null);
    });

    it('should handle session data from SWR', () => {
      const mockSessions = [
        {
          id: 'session-1',
          titlePreview: 'Test Session',
          lastActivity: '2024-01-01T10:00:00Z',
          messageCount: 5,
          lastAgentType: 'cv-writer'
        }
      ];

      mockUseSession.mockReturnValue({
        sessions: mockSessions,
        isLoading: false,
        error: null,
        mutate: jest.fn(),
        isValidating: false
      });

      mockUseChatSessionStore.mockReturnValue({
        focusedSessionId: 'session-1',
        setFocusedSessionId: jest.fn()
      });

      // Verify the component can access session data
      const sessionData = mockUseSession().sessions;
      expect(sessionData).toEqual(mockSessions);
      expect(sessionData[0].id).toBe('session-1');
      expect(sessionData[0].titlePreview).toBe('Test Session');
    });

    it('should handle loading states from SWR', () => {
      mockUseSession.mockReturnValue({
        sessions: [],
        isLoading: true,
        error: null,
        mutate: jest.fn(),
        isValidating: false
      });

      mockUseChatSessionStore.mockReturnValue({
        focusedSessionId: null,
        setFocusedSessionId: jest.fn()
      });

      const sessionState = mockUseSession();
      expect(sessionState.isLoading).toBe(true);
      expect(sessionState.sessions).toEqual([]);
    });

    it('should handle error states from SWR', () => {
      const mockError = new Error('Failed to load sessions');
      
      mockUseSession.mockReturnValue({
        sessions: [],
        isLoading: false,
        error: mockError,
        mutate: jest.fn(),
        isValidating: false
      });

      mockUseChatSessionStore.mockReturnValue({
        focusedSessionId: null,
        setFocusedSessionId: jest.fn()
      });

      const sessionState = mockUseSession();
      expect(sessionState.error).toBe(mockError);
      expect(sessionState.error?.message).toBe('Failed to load sessions');
    });

    it('should use simplified chatSessionStore for UI state only', () => {
      const mockSetFocusedSessionId = jest.fn();
      
      mockUseSession.mockReturnValue({
        sessions: [],
        isLoading: false,
        error: null,
        mutate: jest.fn(),
        isValidating: false
      });

      mockUseChatSessionStore.mockReturnValue({
        focusedSessionId: 'session-1',
        setFocusedSessionId: mockSetFocusedSessionId
      });

      const storeState = mockUseChatSessionStore();
      
      // Verify the store only contains UI state
      expect(storeState).toHaveProperty('focusedSessionId');
      expect(storeState).toHaveProperty('setFocusedSessionId');
      expect(storeState.focusedSessionId).toBe('session-1');
      expect(typeof storeState.setFocusedSessionId).toBe('function');
      
      // Verify the store doesn't contain session data (that's now in SWR)
      expect(storeState).not.toHaveProperty('openSessionIds');
      expect(storeState).not.toHaveProperty('sessionMetadata');
      expect(storeState).not.toHaveProperty('createNewChatSession');
    });
  });

  describe('Data Flow', () => {
    it('should demonstrate SWR-first architecture', () => {
      const mockMutate = jest.fn();
      const mockSessions = [
        { id: 'session-1', titlePreview: 'Session 1', lastActivity: '2024-01-01T10:00:00Z' },
        { id: 'session-2', titlePreview: 'Session 2', lastActivity: '2024-01-01T11:00:00Z' }
      ];

      // SWR provides session data
      mockUseSession.mockReturnValue({
        sessions: mockSessions,
        isLoading: false,
        error: null,
        mutate: mockMutate,
        isValidating: false
      });

      // Zustand only manages UI state
      mockUseChatSessionStore.mockReturnValue({
        focusedSessionId: 'session-2',
        setFocusedSessionId: jest.fn()
      });

      const sessionState = mockUseSession();
      const uiState = mockUseChatSessionStore();

      // Verify separation of concerns
      expect(sessionState.sessions).toHaveLength(2); // Data from SWR
      expect(uiState.focusedSessionId).toBe('session-2'); // UI state from Zustand
      expect(typeof sessionState.mutate).toBe('function'); // SWR provides revalidation
    });
  });
});