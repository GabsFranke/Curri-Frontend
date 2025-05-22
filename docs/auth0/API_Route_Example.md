# Next.js API Route Example with Auth0

This document explains how to create a Next.js API Route (using the App Router) that is protected by Auth0 and can call another external, protected API using an Auth0 access token.

## Scenario

The example demonstrates an API route (`/api/shows`) that:
1.  Ensures the requesting user is authenticated via Auth0.
2.  Retrieves an Auth0 access token.
3.  Uses this access token to fetch data from another backend API (in the original sample, this was a local Express server).
4.  Returns the data from the external API to the client.

This pattern is useful for creating backend-for-frontend (BFF) endpoints that abstract calls to other microservices or external APIs, while enforcing authentication and centrally managing access tokens.

## Key Concepts for App Router API Routes

1.  **Route Handlers:** In the App Router, API routes are created by defining `route.js` or `route.ts` files that export functions corresponding to HTTP methods (e.g., `GET`, `POST`).
2.  **`NextResponse`:** Used to create responses, similar to the Express `res` object.
3.  **Accessing Session & Token:**
    *   To protect the API route and get user session information, you can use `getSession` from `@auth0/nextjs-auth0`.
    *   To get an access token for calling another API, you can use `getAccessToken` from `@auth0/nextjs-auth0`.

## Example Code Snippet (Adapted for App Router Context)

The following is the original example code from `frontend/app/api/shows/route.js`. It uses a custom `auth0` utility from `lib/auth0.js`. In a modern App Router setup with `@auth0/nextjs-auth0` v3+, you'd import `getSession` and `getAccessToken` directly.

```javascript
// app/api/shows/route.js (Original Example - conceptual adaptation for modern Auth0 SDK)
import { NextResponse } from 'next/server';
// For App Router, you'd import getSession and getAccessToken from '@auth0/nextjs-auth0'
// import { getSession, getAccessToken } from '@auth0/nextjs-auth0';

// Assuming 'auth0.js' was a custom wrapper in the sample.
// import { auth0 } from '../../../lib/auth0'; // Original import

export const GET = async function shows(req) { // req object is available
  try {
    // Modern way to get session and access token:
    // const session = await getSession(req); // Pass req and res for App Router handlers
    // if (!session || !session.user) {
    //   return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    // }
    // const { accessToken } = await getAccessToken(req);


    // Original example's way (assuming auth0.getSession() was a utility):
    // const session = await auth0.getSession(); // This line would change
    // if (!session) {
    //   return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    // }
    // const { token: accessToken } = await auth0.getAccessToken(); // This line would change

    // Placeholder for demonstration if session/token logic is adapted
    let accessToken = "DUMMY_ACCESS_TOKEN_FOR_EXAMPLE";
    // --- Start of logic assuming session and accessToken are available ---

    const apiPort = process.env.API_PORT || 3001; // Port of the external API
    const externalApiResponse = await fetch(`http://localhost:${apiPort}/api/shows`, {
      headers: {
        Authorization: `Bearer ${accessToken}` // Use the obtained access token
      }
    });

    if (!externalApiResponse.ok) {
      const errorData = await externalApiResponse.text();
      // Consider logging errorData for server-side diagnostics
      return NextResponse.json(
        { error: `External API responded with status: ${externalApiResponse.status}` },
        { status: externalApiResponse.status }
      );
    }

    const showsData = await externalApiResponse.json();
    return NextResponse.json(showsData);

  } catch (error) {
    // console.error("Error in API route:", error); // Log the actual error
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: error.status || 500 }
    );
  }
};
```

**Key Changes & Notes for App Router with `@auth0/nextjs-auth0` v3+:**

*   **`getSession(req, res)` and `getAccessToken(req, res)`:** When using these functions from `@auth0/nextjs-auth0` within App Router Route Handlers, you typically need to pass the `req` (Request) and `res` (Response-like object, though `NextResponse` is used for returning) objects. However, for simple session/token retrieval, often just `getSession()` and `getAccessToken()` without arguments work if the Auth0 SDK can infer context (e.g., via cookies handled by middleware). The exact usage might depend on the SDK version and specific setup.
*   **Error Handling:** The example includes basic error handling. Robust API routes should log errors comprehensively and return appropriate error responses.
*   **External API URL:** The URL `http://localhost:${apiPort}/api/shows` should be replaced with the actual URL of your protected backend service. This should ideally come from an environment variable.

This pattern allows your Next.js application to act as a secure intermediary or BFF, abstracting backend complexity from the client and ensuring that calls to downstream services are properly authenticated.