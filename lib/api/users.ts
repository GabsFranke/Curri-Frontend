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
