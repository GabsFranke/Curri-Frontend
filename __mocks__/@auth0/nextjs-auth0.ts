// Manual mock for @auth0/nextjs-auth0
// This will be automatically used by Jest

// Signed out until a test says otherwise, as the real hook answers once the session is known.
export const useUser = jest.fn(() => ({ user: undefined, isLoading: false }));
