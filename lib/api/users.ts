/**
 * User API functions
 * Handles user consent, data export, and account management
 */

import { axiosInstance } from './client';

/**
 * Record user consent to Terms and Privacy Policy
 */
export const acceptConsent = async (): Promise<{ success: boolean; message: string }> => {
  const response = await axiosInstance.post('/api/v1/users/me/accept-consent');
  return response.data;
};

/**
 * Check if user has accepted consent
 */
export const getConsentStatus = async (): Promise<{ hasAcceptedConsent: boolean }> => {
  const response = await axiosInstance.get('/api/v1/users/me/consent-status');
  return response.data;
};

/**
 * Export all user data (GDPR compliance)
 */
export const exportUserData = async (): Promise<Record<string, unknown>> => {
  const response = await axiosInstance.get('/api/v1/users/me/export-data');
  return response.data;
};

/**
 * Delete user account permanently (GDPR compliance)
 */
export const deleteUserAccount = async (): Promise<void> => {
  await axiosInstance.delete('/api/v1/users/me');
};

/** The SWR key of the user's photo. */
export const USER_PHOTO_KEY = '/api/v1/users/me/photo';

/** The photo as a `data:image/jpeg` URI, or null when there is none. */
export const getUserPhoto = async (): Promise<{ photo: string | null }> => {
  const response = await axiosInstance.get(USER_PHOTO_KEY);
  return response.data;
};

/** Uploads the photo (a JPEG, PNG or WebP of at most 5 MB); the server strips its location and camera details. */
export const uploadUserPhoto = async (file: File): Promise<{ photo_storage_key: string }> => {
  const body = new FormData();
  body.append('photo', file);
  const response = await axiosInstance.post(USER_PHOTO_KEY, body);
  return response.data;
};

export const deleteUserPhoto = async (): Promise<void> => {
  await axiosInstance.delete(USER_PHOTO_KEY);
};
