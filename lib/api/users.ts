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

/** The point of the photo at the CV photo centre (x and y from 0 to 1 of the whole photo) and the zoom, from 0.4 to 3 (1 just covers the frame). */
export interface PhotoFocus {
  x: number;
  y: number;
  zoom: number;
}

/** The framing used before the photo's size is known; `defaultFocusFor` gives the real default. */
export const DEFAULT_PHOTO_FOCUS: PhotoFocus = { x: 0.5, y: 0.38, zoom: 1 };

export interface UserPhoto {
  /** The cropped photo as a `data:image/jpeg` URI, or null when there is none. */
  photo: string | null;
  /** The whole stored photo as a data URI: what the framer shows. */
  original: string | null;
  focus: PhotoFocus | null;
}

export const getUserPhoto = async (): Promise<UserPhoto> => {
  const response = await axiosInstance.get(USER_PHOTO_KEY);
  return response.data;
};

/** Frames the stored photo. The server clears the thumbnails and PDFs of CVs that show it. */
export const setPhotoFocus = async (focus: PhotoFocus): Promise<{ focus: PhotoFocus }> => {
  const response = await axiosInstance.patch(`${USER_PHOTO_KEY}/focus`, focus);
  return response.data;
};

/** Uploads the photo (a JPEG, PNG or WebP of at most 5 MB); the server strips its location and camera details. */
export const uploadUserPhoto = async (file: File): Promise<{ photo_storage_key: string }> => {
  const body = new FormData();
  body.append('photo', file);
  const response = await axiosInstance.post(USER_PHOTO_KEY, body);
  return response.data;
};

/** Removes the profile photo; `everywhere` also clears every CV's own photo. */
export const deleteUserPhoto = async (everywhere = false): Promise<void> => {
  await axiosInstance.delete(USER_PHOTO_KEY, everywhere ? { params: { everywhere: true } } : undefined);
};

/** The SWR key of one CV's photo. */
export const cvPhotoKey = (cvId: string) => `/api/v1/cvs/${cvId}/photo`;

export interface CvPhoto extends UserPhoto {
  /** This CV has its own photo; false means it shows the profile photo (or the placeholder). */
  own: boolean;
}

export const getCvPhoto = async (cvId: string): Promise<CvPhoto> => {
  const response = await axiosInstance.get(cvPhotoKey(cvId));
  return response.data;
};

/** Frames the photo this CV shows; a CV that follows the profile gets its own copy. */
export const setCvPhotoFocus = async (cvId: string, focus: PhotoFocus): Promise<{ focus: PhotoFocus }> => {
  const response = await axiosInstance.patch(`${cvPhotoKey(cvId)}/focus`, focus);
  return response.data;
};

/** Uploads a photo for this CV only (a JPEG, PNG or WebP of at most 5 MB). */
export const uploadCvPhoto = async (cvId: string, file: File): Promise<{ photo_storage_key: string }> => {
  const body = new FormData();
  body.append('photo', file);
  const response = await axiosInstance.post(cvPhotoKey(cvId), body);
  return response.data;
};

/** Removes this CV's own photo: it shows the profile photo or the placeholder again. */
export const deleteCvPhoto = async (cvId: string): Promise<void> => {
  await axiosInstance.delete(cvPhotoKey(cvId));
};


/** The site language the user chose (or was saved from the page they signed up on); none until one is saved. */
export const getLanguagePreference = async (): Promise<string | undefined> => {
  const response = await axiosInstance.get('/api/v1/users/me');
  const language = response.data?.preferences?.language;
  return typeof language === 'string' ? language : undefined;
};

/** Saves the site language; the server merges it into the other preferences. */
export const setLanguagePreference = async (language: string): Promise<void> => {
  await axiosInstance.patch('/api/v1/users/me/preferences', { language });
};
