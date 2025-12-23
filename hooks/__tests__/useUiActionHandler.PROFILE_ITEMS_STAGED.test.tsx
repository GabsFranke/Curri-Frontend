/**
 * Tests for PROFILE_ITEMS_STAGED UI action handler
 * 
 * Verifies that the handler correctly:
 * - Refreshes the section data
 * - Shows appropriate notifications
 * - Handles different payload combinations
 */

import { renderHook, waitFor } from '@testing-library/react';
import { useUiActionHandler } from '../useUiActionHandler';
import { useVersionStore } from '@/store/versionStore';
import { useUiStore } from '@/store/uiStore';
import { UiAction } from '@/lib/api/agent';

// Mock dependencies
jest.mock('@/store/versionStore');
jest.mock('@/store/uiStore');
jest.mock('@/hooks/useSection', () => ({
  revalidateSection: jest.fn(),
}));
jest.mock('@/store/profileStore', () => ({
  useProfileStore: jest.fn(() => ({
    applyAgentSuggestions: jest.fn(),
    updateProfileItem: jest.fn(),
  })),
}));
jest.mock('@/store/documentEditingStore/documentEditingStore', () => ({
  useDocumentEditingStore: jest.fn(() => ({
    bumpStyleRevision: jest.fn(),
    updateDocument: jest.fn(),
    getDocumentState: jest.fn(),
  })),
}));
jest.mock('@/store/cvViewStore', () => ({
  useCvViewStore: jest.fn(() => ({
    optimisticallyUpdateCvData: jest.fn(),
  })),
}));
jest.mock('../useChatSessionState', () => ({
  useChatSessionState: jest.fn(() => ({
    setActiveAgentId: jest.fn(),
  })),
}));
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

describe('useUiActionHandler - PROFILE_ITEMS_STAGED', () => {
  let mockRevalidateSection: jest.Mock;
  let mockShowSnackbar: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();

    mockRevalidateSection = jest.fn().mockResolvedValue(undefined);
    mockShowSnackbar = jest.fn();

    // Mock revalidateSection from useSection
    const useSection = jest.requireMock('@/hooks/useSection');
    useSection.revalidateSection = mockRevalidateSection;

    (useVersionStore as unknown as jest.Mock).mockReturnValue({
      // versionStore methods if needed
    });

    (useUiStore as unknown as jest.Mock).mockReturnValue({
      showSnackbar: mockShowSnackbar,
    });
  });

  it('should handle PROFILE_ITEMS_STAGED with created items', async () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-1',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        section: 'experience',
        created: [
          { id: '1', job_title: 'Software Engineer' },
          { id: '2', job_title: 'Senior Developer' },
        ],
        enhanced: [],
        updated: [],
        skipped: [],
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(true);
    expect(mockRevalidateSection).toHaveBeenCalledWith('EXPERIENCE', true);

    await waitFor(() => {
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'AI suggested 2 new items for review',
        'info'
      );
    });
  });

  it('should handle PROFILE_ITEMS_STAGED with updated items', async () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-2',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        section: 'education',
        created: [],
        enhanced: [],
        updated: [
          { id: '1', degree: 'Bachelor of Science' },
        ],
        skipped: [],
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(true);
    expect(mockRevalidateSection).toHaveBeenCalledWith('EDUCATION', true);

    await waitFor(() => {
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'AI suggested 1 updated item for review',
        'info'
      );
    });
  });

  it('should handle PROFILE_ITEMS_STAGED with both created and updated items', async () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-3',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        section: 'skills',
        created: [
          { id: '1', skill_name: 'TypeScript' },
        ],
        enhanced: [
          { id: '2', skill_name: 'React' },
        ],
        updated: [
          { id: '3', skill_name: 'Node.js' },
        ],
        skipped: [],
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(true);
    expect(mockRevalidateSection).toHaveBeenCalledWith('SKILLS', true);

    await waitFor(() => {
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'AI suggested 2 new items and 1 updated item for review',
        'info'
      );
    });
  });

  it('should handle PROFILE_ITEMS_STAGED with enhanced items (counted as new)', async () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-4',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        section: 'experience',
        created: [],
        enhanced: [
          { id: '1', job_title: 'Enhanced Position' },
          { id: '2', job_title: 'Another Enhanced Position' },
        ],
        updated: [],
        skipped: [],
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(true);
    expect(mockRevalidateSection).toHaveBeenCalledWith('EXPERIENCE', true);

    await waitFor(() => {
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'AI suggested 2 new items for review',
        'info'
      );
    });
  });

  it('should handle PROFILE_ITEMS_STAGED with no items', async () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-5',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        section: 'projects',
        created: [],
        enhanced: [],
        updated: [],
        skipped: [],
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(true);
    expect(mockRevalidateSection).toHaveBeenCalledWith('PROJECTS', true);

    await waitFor(() => {
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'AI suggestions ready for review',
        'info'
      );
    });
  });

  it('should handle refresh section error gracefully', async () => {
    mockRevalidateSection.mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-6',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        section: 'certifications',
        created: [{ id: '1', name: 'AWS Certified' }],
        enhanced: [],
        updated: [],
        skipped: [],
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(true);
    expect(mockRevalidateSection).toHaveBeenCalledWith('CERTIFICATIONS', true);

    await waitFor(() => {
      // Even on error, the handler shows the info snackbar
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'AI suggested 1 new item for review',
        'info'
      );
    });
  });

  it('should return false if payload is missing section', () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-7',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        created: [{ id: '1' }],
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(false);
    expect(mockRevalidateSection).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('should handle missing payload gracefully', () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-8',
      type: 'PROFILE_ITEMS_STAGED',
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(false);
    expect(mockRevalidateSection).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('should handle missing array fields with defaults', async () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-9',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        section: 'awards',
        // No created, enhanced, updated, or skipped arrays
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(true);
    expect(mockRevalidateSection).toHaveBeenCalledWith('AWARDS', true);

    await waitFor(() => {
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'AI suggestions ready for review',
        'info'
      );
    });
  });

  it('should handle multiple updated items with correct pluralization', async () => {
    const { result } = renderHook(() => useUiActionHandler('test-session'));

    const uiAction: UiAction = {
      id: 'test-action-10',
      type: 'PROFILE_ITEMS_STAGED',
      payload: {
        section: 'publications',
        created: [],
        enhanced: [],
        updated: [
          { id: '1', title: 'Paper 1' },
          { id: '2', title: 'Paper 2' },
          { id: '3', title: 'Paper 3' },
        ],
        skipped: [],
      },
    };

    const handled = result.current.processUiAction(uiAction);

    expect(handled).toBe(true);
    expect(mockRevalidateSection).toHaveBeenCalledWith('PUBLICATIONS', true);

    await waitFor(() => {
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'AI suggested 3 updated items for review',
        'info'
      );
    });
  });
});

