import { withPageAuthRequired } from "@auth0/nextjs-auth0/client";

// This HOC can be used to wrap page components that require authentication
export const AuthGuardComponent = withPageAuthRequired;
