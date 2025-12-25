// Manual mock for @auth0/nextjs-auth0/client
// This will be automatically used by Jest

export const useUser = jest.fn(() => ({
  user: {
    sub: 'auth0|123',
    email: 'test@example.com',
    name: 'Test User',
  },
  isLoading: false,
  error: undefined,
}));
