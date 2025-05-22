import { getAccessToken, useUser } from "@auth0/nextjs-auth0";
import * as apiClient from "../lib/apiClient";

export const useApiClient = () => {
  const { user, error: authError, isLoading: isAuthLoading } = useUser();
  const isAuthenticated = !!user; // Derive isAuthenticated from the user object

  // Helper function to get token and call an API function
  const callWithToken = async (apiFunc: Function, ...args: any[]) => {
    if (isAuthLoading) {
      // Simple busy wait for auth to complete.
      // In a production app, you might want a more sophisticated loading state management.
      await new Promise((resolve) => {
        const checkAuth = () => {
          if (!isAuthLoading) resolve(null);
          else setTimeout(checkAuth, 50);
        };
        checkAuth();
      });
    }

    // Re-check user after loading, as it might have updated
    if (!isAuthenticated) {
      // Use the isAuthenticated variable
      console.error(
        "User is not authenticated after loading. API call aborted."
      );
      throw new Error("UserNotAuthenticated");
    }

    try {
      // Use the imported getAccessToken function from @auth0/nextjs-auth0/client
      // Pass audience and scopes to getAccessToken if needed, as per Auth0 docs for client-side
      const audience = process.env.NEXT_PUBLIC_AUTH0_AUDIENCE;
      if (!audience) {
        console.error(
          "CRITICAL: NEXT_PUBLIC_AUTH0_AUDIENCE is not set in environment variables."
        );
        throw new Error("Auth0 audience is not configured on the client.");
      }
      const tokenResponse = await getAccessToken();

      if (!tokenResponse) {
        console.error(
          "Access token was not present in the response from getAccessToken. Full response:",
          tokenResponse
        );
        throw new Error("Access token could not be retrieved.");
      }
      return await apiFunc(tokenResponse, ...args);
    } catch (error: any) {
      console.error(
        "Error caught in callWithToken (either from getAccessToken or apiFunc):",
        error
      );
      // Log additional properties if it's an Auth0 error object
      if (
        error &&
        typeof error === "object" &&
        ("error" in error || "error_description" in error)
      ) {
        console.error("Auth0 specific error details:", {
          errorName: error.name,
          errorMessage: error.message,
          auth0Error: error.error, // e.g. 'login_required'
          auth0ErrorDescription: error.error_description,
        });
      }
      throw error;
    }
  };

  // Wrapped API functions
  return {
    // User Profile
    fetchUserProfile: () => callWithToken(apiClient.fetchUserProfile),
    updateUserProfileSection: (sectionName: string, data: any) =>
      callWithToken(apiClient.updateUserProfileSection, sectionName, data),
    requestProfileSectionSuggestions: (sectionName: string) =>
      callWithToken(apiClient.requestProfileSectionSuggestions, sectionName),

    // CVs
    fetchCvs: (params?: any) => callWithToken(apiClient.fetchCvs, params),
    fetchCvById: (cvId: string) => callWithToken(apiClient.fetchCvById, cvId),
    finalizeCvPdf: (cvId: string) =>
      callWithToken(apiClient.finalizeCvPdf, cvId),
    getCvDownloadUrl: (cvId: string) =>
      callWithToken(apiClient.getCvDownloadUrl, cvId),
    updateCvMetadata: (cvId: string, data: any) =>
      callWithToken(apiClient.updateCvMetadata, cvId, data),
    deleteCv: (cvId: string) => callWithToken(apiClient.deleteCv, cvId),

    // Templates
    fetchTemplates: () => callWithToken(apiClient.fetchTemplates),

    // Subscriptions
    createCheckoutSession: (planId: string) =>
      callWithToken(apiClient.createCheckoutSession, planId),
    getSubscriptionStatus: () => callWithToken(apiClient.getSubscriptionStatus),

    // Agent Invocation
    invokeAgent: (
      payload: any,
      file?: File // Consider using the specific payload type from apiClient.ts
    ) => callWithToken(apiClient.invokeAgent, payload, file),

    // Test function
    fetchTestProtected: () => callWithToken(apiClient.fetchTestProtected),

    // Auth state from useAuth0 if needed by components
    isAuthLoading,
    authError,
    user,
  };
};
