/**
 * Version API Client
 * 
 * API client methods for profile version operations.
 * Handles all version-related API calls with proper error handling.
 * Every write that changes the active profile also lets Jobs For You
 * refresh its profile-outdated scores once more (`forgetProfileScoreRefresh`).
 */

import { axiosInstance } from './client';
import { forgetProfileScoreRefresh } from '@/lib/jobs/scoreRefreshSteps';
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
  const endpoint = createdBy === 'AGENT' || canonicalId
    ? `/api/v1/profile/${backendSectionType}/draft`
    : `/api/v1/profile/${backendSectionType}`;
  
  const response = await axiosInstance.post(endpoint, {
    sectionType: backendSectionType,
    data,
    createdBy,
    ...(canonicalId && { canonicalId }),
  });
  // An active item changes the profile: Jobs For You may refresh its scores again (a draft does not).
  if (!endpoint.endsWith('/draft')) forgetProfileScoreRefresh();
  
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
  forgetProfileScoreRefresh();
  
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
  forgetProfileScoreRefresh();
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
  forgetProfileScoreRefresh();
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
  forgetProfileScoreRefresh();
  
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
    chosen_version_id: chosenVersionId,
  });
  forgetProfileScoreRefresh();
  
  return response.data;
};

/**
 * Bulk promote drafts to active
 */
export const bulkPromoteDrafts = async (
  versionIds: string[]
): Promise<{ results: ProfileItem[]; errors: Array<{ versionId: string; error: string }> }> => {
  const response = await axiosInstance.post(`/api/v1/profile/versions/bulk-promote`, {
    versionIds,
  });
  forgetProfileScoreRefresh();
  return response.data;
};

/**
 * Bulk delete drafts
 */
export const bulkDeleteDrafts = async (
  versionIds: string[]
): Promise<{ successCount: number; errors: Array<{ versionId: string; error: string }> }> => {
  const response = await axiosInstance.post(`/api/v1/profile/versions/bulk-delete`, {
    versionIds,
  });
  return response.data;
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
