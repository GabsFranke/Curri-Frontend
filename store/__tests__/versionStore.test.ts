/**
 * Version Store Tests
 * 
 * Tests for the version store functionality including:
 * - Loading section data
 * - CRUD operations
 * - Version operations (accept, reject, revert)
 * - Optimistic updates and rollback
 * - Error handling
 */

import { renderHook, act } from '@testing-library/react';
import { useVersionStore } from '../versionStore';
import * as versionApi from '@/lib/api/version';
import { ProfileItem, ItemVersion, CreatorType } from '@/types/profile-schema.types';

// Mock the version API
jest.mock('@/lib/api/version');
const mockedVersionApi = versionApi as jest.Mocked<typeof versionApi>;

// Mock logger
jest.mock('@/lib/logger', () => ({
  debug: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
}));

describe('VersionStore', () => {
  beforeEach(() => {
    // Clear store state before each test
    const { result } = renderHook(() => useVersionStore());
    act(() => {
      result.current.clearCache();
    });
    
    // Clear all mocks
    jest.clearAllMocks();
  });

  describe('loadSection', () => {
    it('should load section data successfully', async () => {
      const mockData = {
        active: [
          {
            version: {
              id: 'v1',
              canonical_id: 'exp-1',
              section_type: 'experience',
              status: 'ACTIVE' as const,
              created_by: 'USER' as CreatorType,
              version: 1,
            } as ItemVersion,
            data: { job_title: 'Developer' },
          } as ProfileItem,
        ],
        drafts: [],
      };

      mockedVersionApi.getSectionData.mockResolvedValue(mockData);

      const { result } = renderHook(() => useVersionStore());

      await act(async () => {
        await result.current.loadSection('experience', true);
      });

      expect(mockedVersionApi.getSectionData).toHaveBeenCalledWith('experience', true);
      expect(result.current.sections.experience.active).toHaveLength(1);
      expect(result.current.sections.experience.drafts).toHaveLength(0);
      expect(result.current.sections.experience.loading).toBe(false);
      expect(result.current.sections.experience.error).toBeNull();
    });

    it('should handle loading errors', async () => {
      const error = new Error('Network error');
      mockedVersionApi.getSectionData.mockRejectedValue(error);

      const { result } = renderHook(() => useVersionStore());

      await act(async () => {
        try {
          await result.current.loadSection('experience', true);
        } catch (_e) {
          // Expected to throw
        }
      });

      expect(result.current.sections.experience.loading).toBe(false);
      expect(result.current.sections.experience.error).toBe('Network error');
    });
  });

  describe('createItem', () => {
    it('should create an active item optimistically', async () => {
      const mockResponse: ProfileItem = {
        version: {
          id: 'v1',
          canonical_id: 'exp-1',
          section_type: 'experience',
          status: 'ACTIVE',
          created_by: 'USER',
          version: 1,
        } as ItemVersion,
        data: { job_title: 'Developer' },
      };

      mockedVersionApi.createItem.mockResolvedValue(mockResponse);

      const { result } = renderHook(() => useVersionStore());

      let createdItem: ProfileItem | undefined;

      await act(async () => {
        createdItem = await result.current.createItem(
          'experience',
          { job_title: 'Developer' },
          'USER'
        );
      });

      expect(mockedVersionApi.createItem).toHaveBeenCalledWith(
        'experience',
        { job_title: 'Developer' },
        'USER',
        undefined
      );
      expect(result.current.sections.experience.active).toHaveLength(1);
      expect(createdItem).toEqual(mockResponse);
    });

    it('should rollback on creation error', async () => {
      const error = new Error('Creation failed');
      mockedVersionApi.createItem.mockRejectedValue(error);

      const { result } = renderHook(() => useVersionStore());

      await act(async () => {
        try {
          await result.current.createItem('experience', { job_title: 'Developer' }, 'USER');
        } catch (_e) {
          // Expected to throw
        }
      });

      expect(result.current.sections.experience.active).toHaveLength(0);
      expect(result.current.sections.experience.error).toBe('Creation failed');
    });
  });

  describe('acceptDraft', () => {
    it('should accept a draft and move it to active', async () => {
      const draftItem: ProfileItem = {
        version: {
          id: 'v2',
          canonical_id: 'exp-1',
          section_type: 'experience',
          status: 'DRAFT',
          created_by: 'AGENT',
          version: 2,
        } as ItemVersion,
        data: { job_title: 'Senior Developer' },
      };

      const activeItem: ProfileItem = {
        version: {
          ...draftItem.version,
          status: 'ACTIVE',
          user_approved: true,
        },
        data: draftItem.data,
      };

      // Setup initial state with draft by loading section
      const { result } = renderHook(() => useVersionStore());
      
      mockedVersionApi.getSectionData.mockResolvedValue({
        active: [],
        drafts: [draftItem],
      });
      
      await act(async () => {
        await result.current.loadSection('experience', true);
      });

      mockedVersionApi.promoteDraft.mockResolvedValue(activeItem);

      await act(async () => {
        await result.current.acceptDraft('v2');
      });

      expect(mockedVersionApi.promoteDraft).toHaveBeenCalledWith('v2');
      expect(result.current.sections.experience.drafts).toHaveLength(0);
      expect(result.current.sections.experience.active).toHaveLength(1);
      expect(result.current.sections.experience.active[0].version.status).toBe('ACTIVE');
    });

    it('should rollback on accept error', async () => {
      const draftItem: ProfileItem = {
        version: {
          id: 'v2',
          canonical_id: 'exp-1',
          section_type: 'experience',
          status: 'DRAFT',
          created_by: 'AGENT',
          version: 2,
        } as ItemVersion,
        data: { job_title: 'Senior Developer' },
      };

      const { result } = renderHook(() => useVersionStore());
      
      mockedVersionApi.getSectionData.mockResolvedValue({
        active: [],
        drafts: [draftItem],
      });
      
      await act(async () => {
        await result.current.loadSection('experience', true);
      });

      const error = new Error('Accept failed');
      mockedVersionApi.promoteDraft.mockRejectedValue(error);

      await act(async () => {
        try {
          await result.current.acceptDraft('v2');
        } catch (_e) {
          // Expected to throw
        }
      });

      expect(result.current.sections.experience.drafts).toHaveLength(1);
      expect(result.current.sections.experience.active).toHaveLength(0);
      expect(result.current.sections.experience.error).toBe('Accept failed');
    });
  });

  describe('rejectDraft', () => {
    it('should reject a draft and remove it', async () => {
      const draftItem: ProfileItem = {
        version: {
          id: 'v2',
          canonical_id: 'exp-1',
          section_type: 'experience',
          status: 'DRAFT',
          created_by: 'AGENT',
          version: 2,
        } as ItemVersion,
        data: { job_title: 'Senior Developer' },
      };

      const { result } = renderHook(() => useVersionStore());
      
      mockedVersionApi.getSectionData.mockResolvedValue({
        active: [],
        drafts: [draftItem],
      });
      
      await act(async () => {
        await result.current.loadSection('experience', true);
      });

      mockedVersionApi.deleteDraft.mockResolvedValue();

      await act(async () => {
        await result.current.rejectDraft('v2');
      });

      expect(mockedVersionApi.deleteDraft).toHaveBeenCalledWith('v2');
      expect(result.current.sections.experience.drafts).toHaveLength(0);
    });
  });

  describe('UI state', () => {
    it('should set editing item', () => {
      const { result } = renderHook(() => useVersionStore());

      act(() => {
        result.current.setEditingItem('item-1');
      });

      expect(result.current.editingItemId).toBe('item-1');

      act(() => {
        result.current.setEditingItem(null);
      });

      expect(result.current.editingItemId).toBeNull();
    });

    it('should set comparing item', () => {
      const { result } = renderHook(() => useVersionStore());

      act(() => {
        result.current.setComparingItem('item-1');
      });

      expect(result.current.comparingItemId).toBe('item-1');

      act(() => {
        result.current.setComparingItem(null);
      });

      expect(result.current.comparingItemId).toBeNull();
    });
  });

  describe('clearCache', () => {
    it('should clear all cached data', async () => {
      const { result } = renderHook(() => useVersionStore());

      // Load some data first
      mockedVersionApi.getSectionData.mockResolvedValue({
        active: [],
        drafts: [],
      });
      
      await act(async () => {
        await result.current.loadSection('experience', true);
      });

      // Verify data exists
      expect(result.current.sections.experience).toBeDefined();

      // Clear cache
      act(() => {
        result.current.clearCache();
      });

      expect(result.current.sections).toEqual({});
      expect(result.current.versionCache).toEqual({});
      expect(result.current.conflicts).toEqual({});
      expect(result.current.optimisticUpdates).toEqual([]);
    });
  });
});
