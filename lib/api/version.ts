/**
 * Version API Client
 * 
 * API client methods for profile version operations.
 * Handles all version-related API calls with proper error handling.
 */

import { axiosInstance } from './client';
import {
  ProfileItem,
  ConflictGroup,
  VersionHistory,
  CreatorType,
  ProfileDataResponse,
} from '@/types/profile-schema.types';

/**
 * Map frontend camelCase section types to backend SCREAMING_SNAKE_CASE
 */
const SECTION_TYPE_MAP: Record<string, string> = {
  'aboutMe': 'ABOUT_ME',
  'experience': 'EXPERIENCE',
  'education': 'EDUCATION',
  'skills': 'SKILLS',
  'skillsSummary': 'SKILLS_SUMMARY',
  'projects': 'PROJECTS',
  'certifications': 'CERTIFICATIONS',
  'publications': 'PUBLICATIONS',
  'awards': 'AWARDS',
  'volunteerExperience': 'VOLUNTEER_EXPERIENCE',
};

/**
 * Convert camelCase section type to SCREAMING_SNAKE_CASE for backend
 */
const toBackendSectionType = (sectionType: string): string => {
  return SECTION_TYPE_MAP[sectionType] || sectionType.toUpperCase();
};

/**
 * Get section data (active items and optionally drafts)
 */
export const getSectionData = async <T = unknown>(
  sectionType: string,
  includeDrafts = false
): Promise<ProfileDataResponse<T>> => {
  const params = includeDrafts ? '?includeDrafts=true' : '';
  const backendSectionType = toBackendSectionType(sectionType);
  const response = await axiosInstance.get(`/api/v1/profile/${backendSectionType}${params}`);
  return response.data;
};

/**
 * Get version history for an item
 */
export const getVersionHistory = async <T = unknown>(
  canonicalId: string
): Promise<VersionHistory<T>> => {
  const response = await axiosInstance.get(`/api/v1/profile/versions/${canonicalId}`);
  return response.data;
};

/**
 * Get version history for multiple items (bulk)
 */
export const getBulkVersionHistory = async <T = unknown>(
  canonicalIds: string[]
): Promise<Record<string, VersionHistory<T>>> => {
  const response = await axiosInstance.post(`/api/v1/profile/versions/bulk`, {
    canonicalIds,
  });
  return response.data;
};

/**
 * Get conflicts for a section or all sections
 */
export const getConflicts = async <T = unknown>(
  sectionType?: string
): Promise<ConflictGroup<T>[]> => {
  const backendSectionType = sectionType ? toBackendSectionType(sectionType) : undefined;
  const params = backendSectionType ? `?sectionType=${backendSectionType}` : '';
  const response = await axiosInstance.get(`/api/v1/profile/conflicts${params}`);
  return response.data;
};

/**
 * Create a new item (active or draft)
 */
export const createItem = async <T = unknown>(
  sectionType: string,
  data: T,
  createdBy: CreatorType = 'USER',
  canonicalId?: string
): Promise<ProfileItem<T>> => {
  const backendSectionType = toBackendSectionType(sectionType);
  const isDraft = createdBy === 'AGENT' || Boolean(canonicalId);
  const endpoint = isDraft
    ? `/api/v1/profile/${backendSectionType}/draft`
    : `/api/v1/profile/${backendSectionType}`;
  
  // The item endpoint's body (CreateItemDto) takes no creator: the backend rejects unknown properties.
  const response = await axiosInstance.post(endpoint, {
    sectionType: backendSectionType,
    data,
    ...(isDraft && { createdBy }),
    ...(canonicalId && { canonicalId }),
  });
  
  return response.data;
};

/**
 * Update a draft item
 */
export const updateDraft = async <T = unknown>(
  versionId: string,
  data: T,
  userEdited?: boolean
): Promise<ProfileItem<T>> => {
  const response = await axiosInstance.put(`/api/v1/profile/versions/${versionId}`, {
    data,
    ...(userEdited !== undefined && { user_edited: userEdited }),
  });
  
  return response.data;
};

/**
 * Update an active item (creates new ACTIVE version with history)
 */
export const updateActiveItem = async <T = unknown>(
  sectionType: string,
  canonicalId: string,
  data: T
): Promise<ProfileItem<T>> => {
  const backendSectionType = toBackendSectionType(sectionType);
  const response = await axiosInstance.put(`/api/v1/profile/${backendSectionType}/${canonicalId}`, {
    data,
  });
  
  return response.data;
};

/**
 * Delete an item (archives all versions)
 */
export const deleteItem = async (
  sectionType: string,
  canonicalId: string
): Promise<void> => {
  const backendSectionType = toBackendSectionType(sectionType);
  await axiosInstance.delete(`/api/v1/profile/${backendSectionType}/${canonicalId}`);
};

/**
 * Delete a draft item
 */
export const deleteDraft = async (versionId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/profile/versions/${versionId}`);
};

/**
 * Promote a draft to active
 */
export const promoteDraft = async <T = unknown>(
  versionId: string
): Promise<ProfileItem<T>> => {
  const response = await axiosInstance.post(`/api/v1/profile/versions/${versionId}/promote`);
  return response.data;
};

/**
 * Revert to a previous version
 */
export const revertToVersion = async <T = unknown>(
  canonicalId: string,
  versionId: string
): Promise<ProfileItem<T>> => {
  const response = await axiosInstance.post(`/api/v1/profile/versions/${versionId}/revert`, {
    canonical_id: canonicalId,
  });
  
  return response.data;
};

/**
 * Resolve a conflict by choosing one version
 */
export const resolveConflict = async <T = unknown>(
  canonicalId: string,
  chosenVersionId: string
): Promise<ProfileItem<T>> => {
  const response = await axiosInstance.post(`/api/v1/profile/conflicts/${canonicalId}/resolve`, {
    chosenVersionId,
  });
  
  return response.data;
};

/** The most version ids one bulk request takes (the backend's BulkVersionIdsDto). */
const BULK_VERSION_IDS_MAX = 100;

/** Splits version ids into groups of at most BULK_VERSION_IDS_MAX. */
const toBulkChunks = (versionIds: string[]): string[][] => {
  const chunks: string[][] = [];
  for (let start = 0; start < versionIds.length; start += BULK_VERSION_IDS_MAX) {
    chunks.push(versionIds.slice(start, start + BULK_VERSION_IDS_MAX));
  }
  return chunks;
};

/**
 * Bulk promote drafts to active. Sends at most 100 ids per request, one
 * request after another, and merges their results and errors. A request that
 * fails throws; the requests before it have already gone through.
 */
export const bulkPromoteDrafts = async (
  versionIds: string[]
): Promise<{ results: ProfileItem[]; errors: Array<{ versionId: string; error: string }> }> => {
  const results: ProfileItem[] = [];
  const errors: Array<{ versionId: string; error: string }> = [];
  for (const chunk of toBulkChunks(versionIds)) {
    const response = await axiosInstance.post(`/api/v1/profile/versions/bulk-promote`, {
      versionIds: chunk,
    });
    results.push(...response.data.results);
    errors.push(...response.data.errors);
  }
  return { results, errors };
};

/**
 * Bulk delete drafts. Sends at most 100 ids per request, one request after
 * another, and adds up their counts and errors. A request that fails throws;
 * the requests before it have already gone through.
 */
export const bulkDeleteDrafts = async (
  versionIds: string[]
): Promise<{ successCount: number; errors: Array<{ versionId: string; error: string }> }> => {
  let successCount = 0;
  const errors: Array<{ versionId: string; error: string }> = [];
  for (const chunk of toBulkChunks(versionIds)) {
    const response = await axiosInstance.post(`/api/v1/profile/versions/bulk-delete`, {
      versionIds: chunk,
    });
    successCount += response.data.successCount;
    errors.push(...response.data.errors);
  }
  return { successCount, errors };
};

/**
 * Bulk accept all drafts in a section
 */
export const acceptAllDrafts = async (
  sectionType: string,
  draftVersionIds: string[]
): Promise<ProfileItem[]> => {
  const { results } = await bulkPromoteDrafts(draftVersionIds);
  return results;
};

/**
 * Bulk reject all drafts in a section
 */
export const rejectAllDrafts = async (
  sectionType: string,
  draftVersionIds: string[]
): Promise<void> => {
  await bulkDeleteDrafts(draftVersionIds);
};
