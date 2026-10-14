/**
 * Version API Client Tests
 * 
 * Tests for profile version API client methods.
 * These tests verify the API client correctly calls endpoints and handles responses.
 */

import { axiosInstance } from '../client';
import { forgetProfileScoreRefresh } from '@/lib/jobs/scoreRefreshSteps';
import {
  getSectionData,
  getVersionHistory,
  getConflicts,
  createItem,
  updateDraft,
  updateActiveItem,
  deleteItem,
  deleteDraft,
  promoteDraft,
  revertToVersion,
  resolveConflict,
  acceptAllDrafts,
  rejectAllDrafts,
} from '../version';

jest.mock('@/lib/jobs/scoreRefreshSteps', () => ({ forgetProfileScoreRefresh: jest.fn() }));

// Mock axios instance
jest.mock('../client', () => ({
  axiosInstance: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('Version API Client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getSectionData', () => {
    it('should get active items without drafts', async () => {
      const mockResponse = {
        data: {
          active: [{ id: '1', data: { title: 'Test' } }],
        },
      };
      (axiosInstance.get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getSectionData('experience', false);

      expect(axiosInstance.get).toHaveBeenCalledWith('/api/v1/profile/EXPERIENCE');
      expect(result).toEqual(mockResponse.data);
    });

    it('should get active items with drafts', async () => {
      const mockResponse = {
        data: {
          active: [{ id: '1', data: { title: 'Test' } }],
          drafts: [{ id: '2', data: { title: 'Draft' } }],
        },
      };
      (axiosInstance.get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getSectionData('experience', true);

      expect(axiosInstance.get).toHaveBeenCalledWith('/api/v1/profile/EXPERIENCE?includeDrafts=true');
      expect(result).toEqual(mockResponse.data);
    });

    it('should convert camelCase section types to SCREAMING_SNAKE_CASE', async () => {
      const mockResponse = { data: { active: [] } };
      (axiosInstance.get as jest.Mock).mockResolvedValue(mockResponse);

      await getSectionData('aboutMe', false);
      expect(axiosInstance.get).toHaveBeenCalledWith('/api/v1/profile/ABOUT_ME');

      await getSectionData('skillsSummary', false);
      expect(axiosInstance.get).toHaveBeenCalledWith('/api/v1/profile/SKILLS_SUMMARY');

      await getSectionData('volunteerExperience', false);
      expect(axiosInstance.get).toHaveBeenCalledWith('/api/v1/profile/VOLUNTEER_EXPERIENCE');
    });
  });

  describe('getVersionHistory', () => {
    it('should get version history for a canonical ID', async () => {
      const mockResponse = {
        data: {
          canonical_id: 'experience-123',
          versions: [
            { id: '1', version: 2, status: 'ACTIVE' },
            { id: '2', version: 1, status: 'SUPERSEDED' },
          ],
          current: { id: '1', version: 2, status: 'ACTIVE' },
        },
      };
      (axiosInstance.get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getVersionHistory('experience-123');

      expect(axiosInstance.get).toHaveBeenCalledWith('/api/v1/profile/versions/experience-123');
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('getConflicts', () => {
    it('should get all conflicts', async () => {
      const mockResponse = {
        data: [
          {
            canonical_id: 'experience-123',
            section_type: 'EXPERIENCE',
            active: { id: '1', version: 1 },
            drafts: [
              { id: '2', version: 2 },
              { id: '3', version: 3 },
            ],
          },
        ],
      };
      (axiosInstance.get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getConflicts();

      expect(axiosInstance.get).toHaveBeenCalledWith('/api/v1/profile/conflicts');
      expect(result).toEqual(mockResponse.data);
    });

    it('should get conflicts for a specific section with camelCase conversion', async () => {
      const mockResponse = { data: [] };
      (axiosInstance.get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getConflicts('experience');

      expect(axiosInstance.get).toHaveBeenCalledWith('/api/v1/profile/conflicts?sectionType=EXPERIENCE');
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('createItem', () => {
    it('should create an active item (user-created) with camelCase conversion', async () => {
      const mockData = { title: 'Test', company: 'Acme' };
      const mockResponse = {
        data: {
          id: '1',
          canonical_id: 'experience-123',
          version: 1,
          status: 'ACTIVE',
          created_by: 'USER',
          data: mockData,
        },
      };
      (axiosInstance.post as jest.Mock).mockResolvedValue(mockResponse);

      const result = await createItem('experience', mockData, 'USER');

      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/EXPERIENCE', {
        sectionType: 'EXPERIENCE',
        data: mockData,
        createdBy: 'USER',
      });
      expect(result).toEqual(mockResponse.data);
    });

    it('should create a draft item (agent-created) with camelCase conversion', async () => {
      const mockData = { title: 'Test', company: 'Acme' };
      const mockResponse = {
        data: {
          id: '1',
          canonical_id: 'experience-123',
          version: 1,
          status: 'DRAFT',
          created_by: 'AGENT',
          data: mockData,
        },
      };
      (axiosInstance.post as jest.Mock).mockResolvedValue(mockResponse);

      const result = await createItem('experience', mockData, 'AGENT');

      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/EXPERIENCE/draft', {
        sectionType: 'EXPERIENCE',
        data: mockData,
        createdBy: 'AGENT',
      });
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('updateDraft', () => {
    it('should update a draft version', async () => {
      const mockData = { title: 'Updated', company: 'Acme' };
      const mockResponse = {
        data: {
          id: '1',
          version: 2,
          status: 'DRAFT',
          data: mockData,
        },
      };
      (axiosInstance.put as jest.Mock).mockResolvedValue(mockResponse);

      const result = await updateDraft('version-123', mockData);

      expect(axiosInstance.put).toHaveBeenCalledWith('/api/v1/profile/versions/version-123', {
        data: mockData,
      });
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('deleteDraft', () => {
    it('should delete a draft version', async () => {
      (axiosInstance.delete as jest.Mock).mockResolvedValue({});

      await deleteDraft('version-123');

      expect(axiosInstance.delete).toHaveBeenCalledWith('/api/v1/profile/versions/version-123');
    });
  });

  describe('promoteDraft', () => {
    it('should promote a draft to active', async () => {
      const mockResponse = {
        data: {
          id: '1',
          version: 2,
          status: 'ACTIVE',
        },
      };
      (axiosInstance.post as jest.Mock).mockResolvedValue(mockResponse);

      const result = await promoteDraft('version-123');

      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/versions/version-123/promote');
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('revertToVersion', () => {
    it('should revert to a previous version', async () => {
      const mockResponse = {
        data: {
          id: '3',
          version: 3,
          status: 'ACTIVE',
        },
      };
      (axiosInstance.post as jest.Mock).mockResolvedValue(mockResponse);

      const result = await revertToVersion('experience-123', 'version-1');

      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/versions/version-1/revert', {
        canonical_id: 'experience-123',
      });
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('resolveConflict', () => {
    it('should resolve a conflict by choosing a version', async () => {
      const mockResponse = {
        data: {
          id: '2',
          version: 2,
          status: 'ACTIVE',
        },
      };
      (axiosInstance.post as jest.Mock).mockResolvedValue(mockResponse);

      const result = await resolveConflict('experience-123', 'version-2');

      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/conflicts/experience-123/resolve', {
        chosen_version_id: 'version-2',
      });
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('Jobs For You score refresh', () => {
    const ok = { data: { results: [], errors: [] } };

    it('lets the profile scores refresh again after every write to the active profile', async () => {
      (axiosInstance.post as jest.Mock).mockResolvedValue(ok);
      (axiosInstance.put as jest.Mock).mockResolvedValue(ok);
      (axiosInstance.delete as jest.Mock).mockResolvedValue(ok);

      await createItem('skills', { name: 'Go' });
      await updateActiveItem('skills', 'c-1', { name: 'Go' });
      await deleteItem('skills', 'c-1');
      await promoteDraft('v-1');
      await revertToVersion('c-1', 'v-1');
      await resolveConflict('c-1', 'v-1');
      await acceptAllDrafts('skills', ['v-1']);

      expect(forgetProfileScoreRefresh).toHaveBeenCalledTimes(7);
    });

    it('leaves it alone for drafts and failed writes', async () => {
      (axiosInstance.post as jest.Mock).mockResolvedValue(ok);
      (axiosInstance.put as jest.Mock).mockResolvedValue(ok);
      (axiosInstance.delete as jest.Mock).mockResolvedValue(ok);

      await createItem('skills', { name: 'Go' }, 'AGENT');
      await createItem('skills', { name: 'Go' }, 'USER', 'c-1');
      await updateDraft('v-1', { name: 'Go' });
      await deleteDraft('v-1');
      await rejectAllDrafts('skills', ['v-1']);
      (axiosInstance.put as jest.Mock).mockRejectedValueOnce(new Error('offline'));
      await expect(updateActiveItem('skills', 'c-1', { name: 'Go' })).rejects.toThrow('offline');

      expect(forgetProfileScoreRefresh).not.toHaveBeenCalled();
    });
  });

  describe('Bulk operations', () => {
    describe('acceptAllDrafts', () => {
      it('should use bulk promote endpoint', async () => {
        const mockResponse = {
          data: {
            results: [
              { id: 'draft-1', status: 'ACTIVE' },
              { id: 'draft-2', status: 'ACTIVE' },
              { id: 'draft-3', status: 'ACTIVE' },
            ],
            errors: [],
          },
        };
        (axiosInstance.post as jest.Mock).mockResolvedValue(mockResponse);

        const draftIds = ['draft-1', 'draft-2', 'draft-3'];
        const results = await acceptAllDrafts('experience', draftIds);

        expect(axiosInstance.post).toHaveBeenCalledTimes(1);
        expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/versions/bulk-promote', {
          versionIds: draftIds,
        });
        expect(results).toHaveLength(3);
      });
    });

    describe('rejectAllDrafts', () => {
      it('should use bulk delete endpoint', async () => {
        const mockResponse = {
          data: {
            successCount: 3,
            errors: [],
          },
        };
        (axiosInstance.post as jest.Mock).mockResolvedValue(mockResponse);

        const draftIds = ['draft-1', 'draft-2', 'draft-3'];
        await rejectAllDrafts('experience', draftIds);

        expect(axiosInstance.post).toHaveBeenCalledTimes(1);
        expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/versions/bulk-delete', {
          versionIds: draftIds,
        });
      });
    });
  });
});
