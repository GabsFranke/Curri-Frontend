import { publicAxiosInstance } from "./client";

export interface ValidateTokenResponse {
  valid: boolean;
  email?: string;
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
