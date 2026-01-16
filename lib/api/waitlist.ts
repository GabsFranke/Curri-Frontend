import { publicAxiosInstance } from "./client";

export interface WaitlistSubmissionData {
  email: string;
  name?: string;
  metadata?: Record<string, unknown>;
}

export interface WaitlistSubmissionResponse {
  id: string;
  message: string;
}

export interface ValidateTokenResponse {
  valid: boolean;
  email?: string;
}

/**
 * Submit email to waitlist
 * Public endpoint - no authentication required
 */
export async function submitToWaitlist(
  data: WaitlistSubmissionData
): Promise<WaitlistSubmissionResponse> {
  const response = await publicAxiosInstance.post<WaitlistSubmissionResponse>(
    "/api/v1/waitlist",
    data
  );
  return response.data;
}

/**
 * Validate invite token
 * Public endpoint - no authentication required
 */
export async function validateInviteToken(
  token: string
): Promise<ValidateTokenResponse> {
  const response = await publicAxiosInstance.get<ValidateTokenResponse>(
    `/api/v1/waitlist/validate/${token}`
  );
  return response.data;
}

export interface ActivateInviteResponse {
  message: string;
  email: string;
  passwordSetupUrl?: string;
}

/**
 * Activate invite - creates Auth0 user and sends password setup email
 * Public endpoint - no authentication required
 */
export async function activateInvite(
  token: string
): Promise<ActivateInviteResponse> {
  const url = `/api/v1/waitlist/activate/${token}`;
  const response = await publicAxiosInstance.post<ActivateInviteResponse>(url);
  return response.data;
}
