/**
 * useBulkVersionHistory Hook Tests
 *
 * The bulk histories feed each card's comparison, so they must include a
 * draft the agent adds to an item the section already shows.
 */

import { renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { useBulkVersionHistory, getBulkVersionHistoryCacheKey } from '../useVersionHistory';
import * as versionApi from '@/lib/api/version';
import { ItemVersion, VersionHistory } from '@/types/profile-schema.types';

jest.mock('@/lib/api/version');

const mockGetBulkVersionHistory = versionApi.getBulkVersionHistory as jest.MockedFunction<
  typeof versionApi.getBulkVersionHistory
>;

const version = (id: string, status: ItemVersion['status'], n: number): ItemVersion => ({
  id,
  auth0_user_id: 'user123',
  canonical_id: 'c1',
  section_type: 'EXPERIENCE',
  status,
  version: n,
  parent_id: null,
  created_by: status === 'DRAFT' ? 'AGENT' : 'USER',
  created_at: '2026-10-18T00:00:00Z',
  user_approved: status !== 'DRAFT',
  user_edited: false,
  data: { title: `Title ${n}` },
});

const history = (...versions: ItemVersion[]): Record<string, VersionHistory> => ({
  c1: { canonical_id: 'c1', versions, current: versions.find((v) => v.status === 'ACTIVE') ?? null },
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);

describe('useBulkVersionHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches the histories again when the agent adds a draft to an item already shown', async () => {
    const v1 = version('v1', 'SUPERSEDED', 1);
    const v2 = version('v2', 'ACTIVE', 2);
    const v3 = version('v3', 'DRAFT', 3);
    mockGetBulkVersionHistory
      .mockResolvedValueOnce(history(v2, v1))
      .mockResolvedValueOnce(history(v3, v2, v1));

    const { result, rerender } = renderHook(
      ({ versionKeys }: { versionKeys: string[] }) =>
        useBulkVersionHistory(['c1'], true, versionKeys),
      { wrapper, initialProps: { versionKeys: ['v2:ACTIVE'] } }
    );
    await waitFor(() => expect(result.current.getVersions('c1')).toHaveLength(2));

    rerender({ versionKeys: ['v2:ACTIVE', 'v3:DRAFT'] });

    await waitFor(() =>
      expect(result.current.getVersions('c1').map((v) => v.id)).toEqual(['v3', 'v2', 'v1'])
    );
    expect(mockGetBulkVersionHistory).toHaveBeenCalledTimes(2);
  });

  it('keeps the previous histories while the changed key loads', async () => {
    const v2 = version('v2', 'ACTIVE', 2);
    const v1 = version('v1', 'SUPERSEDED', 1);
    let resolveSecond: (value: Record<string, VersionHistory>) => void = () => {};
    mockGetBulkVersionHistory
      .mockResolvedValueOnce(history(v2, v1))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve; }));

    const { result, rerender } = renderHook(
      ({ versionKeys }: { versionKeys: string[] }) =>
        useBulkVersionHistory(['c1'], true, versionKeys),
      { wrapper, initialProps: { versionKeys: ['v2:ACTIVE'] } }
    );
    await waitFor(() => expect(result.current.getVersions('c1')).toHaveLength(2));

    rerender({ versionKeys: ['v2:ACTIVE', 'v3:DRAFT'] });
    await waitFor(() => expect(mockGetBulkVersionHistory).toHaveBeenCalledTimes(2));

    expect(result.current.getVersions('c1').map((v) => v.id)).toEqual(['v2', 'v1']);
    resolveSecond(history(version('v3', 'DRAFT', 3), v2, v1));
    await waitFor(() => expect(result.current.getVersions('c1')).toHaveLength(3));
  });
});

describe('getBulkVersionHistoryCacheKey', () => {
  it('is the same for the same items in any order', () => {
    expect(getBulkVersionHistoryCacheKey(['b', 'a'], ['v2:ACTIVE', 'v1:DRAFT'])).toEqual(
      getBulkVersionHistoryCacheKey(['a', 'b'], ['v1:DRAFT', 'v2:ACTIVE'])
    );
  });

  it('changes when a shown version is added or changes status, with the same canonical IDs', () => {
    const before = getBulkVersionHistoryCacheKey(['c1'], ['v2:ACTIVE']);

    expect(getBulkVersionHistoryCacheKey(['c1'], ['v2:ACTIVE', 'v3:DRAFT'])).not.toEqual(before);
    expect(getBulkVersionHistoryCacheKey(['c1'], ['v2:SUPERSEDED'])).not.toEqual(before);
  });
});
