/**
 * Version Store Tests
 * 
 * Tests for the version store functionality including:
 * - CRUD operations
 * - Version operations (accept, reject)
 * - Optimistic updates and rollback
 * - Error handling
 */

import { renderHook, act } from '@testing-library/react';
import { useVersionStore } from '../versionStore';
import * as versionApi from '@/lib/api/version';
import { ProfileItem, ItemVersion } from '@/types/profile-schema.types';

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

const seedDrafts = (drafts: ProfileItem[]) => {
  act(() => {
    useVersionStore.setState({
      sections: {
        experience: { active: [], drafts, loading: false, error: null, lastLoaded: null },
      },
    });
  });
};

describe('VersionStore', () => {
  beforeEach(() => {
    // Clear store state before each test
    useVersionStore.setState({ sections: {}, optimisticUpdates: [] });
    
    // Clear all mocks
    jest.clearAllMocks();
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

      const { result } = renderHook(() => useVersionStore());

      seedDrafts([draftItem]);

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
      
      seedDrafts([draftItem]);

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
      
      seedDrafts([draftItem]);

      mockedVersionApi.deleteDraft.mockResolvedValue();

      await act(async () => {
        await result.current.rejectDraft('v2');
      });

      expect(mockedVersionApi.deleteDraft).toHaveBeenCalledWith('v2');
      expect(result.current.sections.experience.drafts).toHaveLength(0);
    });
  });
});
