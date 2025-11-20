/**
 * useSection Hook Tests
 * 
 * Tests for the SWR-based section data fetching hook.
 */

import { renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { useSection, getSectionCacheKey, revalidateSection, clearSectionCache } from '../useSection';
import * as versionApi from '@/lib/api/version';
import { ProfileDataResponse, ProfileItem, ItemVersion } from '@/types/profile-schema.types';

// Mock the version API
jest.mock('@/lib/api/version');

const mockGetSectionData = versionApi.getSectionData as jest.MockedFunction<typeof versionApi.getSectionData>;

describe('useSection', () => {
  const mockVersion: ItemVersion = {
    id: 'v1',
    auth0_user_id: 'user123',
    canonical_id: 'c1',
    section_type: 'EXPERIENCE',
    status: 'ACTIVE',
    version: 1,
    parent_id: null,
    created_by: 'USER',
    created_at: '2024-01-01T00:00:00Z',
    user_approved: true,
    user_edited: false,
    data: { title: 'Software Engineer' },
  };

  const mockSectionData: ProfileDataResponse = {
    active: [
      {
        version: mockVersion,
        data: { title: 'Software Engineer' },
        hasDrafts: false,
        hasConflicts: false,
        versionCount: 1,
      },
    ],
    drafts: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    clearSectionCache(); // Clear SWR cache between tests
  });

  it('should fetch section data on mount', async () => {
    mockGetSectionData.mockResolvedValueOnce(mockSectionData);

    const { result } = renderHook(() => useSection('experience'), {
      wrapper: ({ children }) => (
        <SWRConfig value={{ provider: () => new Map() }}>
          {children}
        </SWRConfig>
      ),
    });

    // Initially loading
    expect(result.current.isLoading).toBe(true);
    expect(result.current.hasData).toBe(false);

    // Wait for data to load
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Data should be loaded
    expect(result.current.hasData).toBe(true);
    expect(result.current.active).toEqual(mockSectionData.active);
    expect(result.current.drafts).toEqual(mockSectionData.drafts);
    expect(mockGetSectionData).toHaveBeenCalledWith('experience', true);
  });

  it('should return empty arrays when no data', async () => {
    mockGetSectionData.mockResolvedValueOnce({ active: [], drafts: [] });

    const { result } = renderHook(() => useSection('experience'), {
      wrapper: ({ children }) => (
        <SWRConfig value={{ provider: () => new Map() }}>
          {children}
        </SWRConfig>
      ),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.active).toEqual([]);
    expect(result.current.drafts).toEqual([]);
  });

  it('should handle errors', async () => {
    const mockError = new Error('Network error');
    mockGetSectionData.mockRejectedValueOnce(mockError);

    const { result } = renderHook(() => useSection('experience'), {
      wrapper: ({ children }) => (
        <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
          {children}
        </SWRConfig>
      ),
    });

    await waitFor(() => {
      expect(result.current.error).toBeDefined();
    });

    expect(result.current.error).toBe(mockError);
    expect(result.current.hasData).toBe(false);
  });

  it('should support includeDrafts parameter', async () => {
    mockGetSectionData.mockResolvedValueOnce({ active: mockSectionData.active, drafts: [] });

    const { result } = renderHook(() => useSection('experience', false), {
      wrapper: ({ children }) => (
        <SWRConfig value={{ provider: () => new Map() }}>
          {children}
        </SWRConfig>
      ),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockGetSectionData).toHaveBeenCalledWith('experience', false);
  });

  describe('getSectionCacheKey', () => {
    it('should generate correct cache key', () => {
      expect(getSectionCacheKey('experience', true)).toEqual(['section', 'experience', true]);
      expect(getSectionCacheKey('education', false)).toEqual(['section', 'education', false]);
    });
  });
});
