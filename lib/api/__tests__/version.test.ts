/**
 * Version API Client Tests
 * 
 * Tests for profile version API client methods.
 * These tests verify the API client correctly calls endpoints and handles responses.
 */

import { axiosInstance } from '../client';
import {
  getSectionData,
  getVersionHistory,
  getConflicts,
  createItem,
  updateDraft,
  updateActiveItem,
  deleteItem,
  getBulkVersionHistory,
  deleteDraft,
  promoteDraft,
  revertToVersion,
  resolveConflict,
  acceptAllDrafts,
  rejectAllDrafts,
  bulkPromoteDrafts,
  bulkDeleteDrafts,
} from '../version';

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

      // CreateItemDto has no createdBy, and the backend rejects properties its DTO does not declare.
      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/EXPERIENCE', {
        sectionType: 'EXPERIENCE',
        data: mockData,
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

      // ResolveConflictDto's field is chosenVersionId; any other name is rejected.
      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/conflicts/experience-123/resolve', {
        chosenVersionId: 'version-2',
      });
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('request shapes the profile page sends', () => {
    it('creates a draft of an existing item with its canonical ID and creator', async () => {
      (axiosInstance.post as jest.Mock).mockResolvedValue({ data: {} });

      await createItem('EXPERIENCE', { job_title: 'Dev' }, 'USER', 'experience-1');

      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/EXPERIENCE/draft', {
        sectionType: 'EXPERIENCE',
        data: { job_title: 'Dev' },
        createdBy: 'USER',
        canonicalId: 'experience-1',
      });
    });

    it('saves an active item as a new version with only its data', async () => {
      (axiosInstance.put as jest.Mock).mockResolvedValue({ data: {} });

      await updateActiveItem('ABOUT_ME', 'about_me-1', { name: 'Maya' });

      expect(axiosInstance.put).toHaveBeenCalledWith('/api/v1/profile/ABOUT_ME/about_me-1', { data: { name: 'Maya' } });
    });

    it("updates a draft with user_edited, the name UpdateDraftVersionDto declares", async () => {
      (axiosInstance.put as jest.Mock).mockResolvedValue({ data: {} });

      await updateDraft('version-3', { job_title: 'Dev' }, true);

      expect(axiosInstance.put).toHaveBeenCalledWith('/api/v1/profile/versions/version-3', {
        data: { job_title: 'Dev' },
        user_edited: true,
      });
    });

    it('deletes an item by section and canonical ID', async () => {
      (axiosInstance.delete as jest.Mock).mockResolvedValue({});

      await deleteItem('experience', 'experience-1');

      expect(axiosInstance.delete).toHaveBeenCalledWith('/api/v1/profile/EXPERIENCE/experience-1');
    });

    it('asks for several histories at once by canonical ID', async () => {
      (axiosInstance.post as jest.Mock).mockResolvedValue({ data: {} });

      await getBulkVersionHistory(['experience-1', 'experience-2']);

      expect(axiosInstance.post).toHaveBeenCalledWith('/api/v1/profile/versions/bulk', { canonicalIds: ['experience-1', 'experience-2'] });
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

    describe('250 ids, over the backend cap of 100 per request', () => {
      const ids = Array.from({ length: 250 }, (_, index) => `version-${index}`);
      const sentChunks = () => (axiosInstance.post as jest.Mock).mock.calls.map(([, body]) => body.versionIds);

      // Each request fails its first id; tracks how many requests are open at once
      let inFlight = 0;
      let maxInFlight = 0;
      const respondPerChunk = (data: (chunk: string[]) => unknown) =>
        (axiosInstance.post as jest.Mock).mockImplementation(async (_url: string, body: { versionIds: string[] }) => {
          inFlight += 1;
          maxInFlight = Math.max(maxInFlight, inFlight);
          await Promise.resolve();
          inFlight -= 1;
          return { data: data(body.versionIds) };
        });

      beforeEach(() => {
        inFlight = 0;
        maxInFlight = 0;
      });

      it('promotes in requests of 100, 100 and 50, one at a time, and merges results and errors', async () => {
        respondPerChunk((chunk) => ({
          results: chunk.slice(1).map((id) => ({ id })),
          errors: [{ versionId: chunk[0], error: 'Version not found' }],
        }));

        const { results, errors } = await bulkPromoteDrafts(ids);

        expect(axiosInstance.post).toHaveBeenCalledTimes(3);
        expect((axiosInstance.post as jest.Mock).mock.calls.every(([url]) => url === '/api/v1/profile/versions/bulk-promote')).toBe(true);
        expect(sentChunks()).toEqual([ids.slice(0, 100), ids.slice(100, 200), ids.slice(200)]);
        expect(maxInFlight).toBe(1);
        expect(results).toHaveLength(247);
        expect(errors).toEqual([
          { versionId: 'version-0', error: 'Version not found' },
          { versionId: 'version-100', error: 'Version not found' },
          { versionId: 'version-200', error: 'Version not found' },
        ]);
      });

      it('deletes in requests of 100, 100 and 50, one at a time, and adds up counts and errors', async () => {
        respondPerChunk((chunk) => ({
          successCount: chunk.length - 1,
          errors: [{ versionId: chunk[0], error: 'Version not found' }],
        }));

        const { successCount, errors } = await bulkDeleteDrafts(ids);

        expect(axiosInstance.post).toHaveBeenCalledTimes(3);
        expect((axiosInstance.post as jest.Mock).mock.calls.every(([url]) => url === '/api/v1/profile/versions/bulk-delete')).toBe(true);
        expect(sentChunks()).toEqual([ids.slice(0, 100), ids.slice(100, 200), ids.slice(200)]);
        expect(maxInFlight).toBe(1);
        expect(successCount).toBe(247);
        expect(errors.map((error) => error.versionId)).toEqual(['version-0', 'version-100', 'version-200']);
      });

      it('throws when a request fails and sends none after it', async () => {
        (axiosInstance.post as jest.Mock)
          .mockResolvedValueOnce({ data: { successCount: 100, errors: [] } })
          .mockRejectedValueOnce(new Error('Network Error'));

        await expect(bulkDeleteDrafts(ids)).rejects.toThrow('Network Error');
        expect(axiosInstance.post).toHaveBeenCalledTimes(2);
      });
    });
  });
});
