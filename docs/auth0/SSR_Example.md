# Server-Side Rendering (SSR) Example with Auth0 in Next.js

This document explains how to create a Server-Side Rendered (SSR) page in Next.js (using the App Router) and access user session information via Auth0.

## Scenario

The example demonstrates a page that is rendered on the server. If the page is protected, only logged-in users can access it. The user's session data, including profile information, can be accessed during the server-side rendering process.

## Key Concepts for App Router

1.  **Server Components:** In the Next.js App Router, React Server Components are the default. These components execute on the server.
2.  **Accessing Session Data:** To get user session data in a Server Component, you can use `getSession` from `@auth0/nextjs-auth0`.
3.  **Protecting Routes:**
    *   **Middleware:** The recommended way to protect routes in the App Router is by using Next.js Middleware. You can use `withMiddlewareAuthRequired` from `@auth0/nextjs-auth0` in your `middleware.ts` file to protect specific paths.
    *   **`withPageAuthRequired` (for Pages Router):** The original example mentions `withPageAuthRequired`. While this utility is primarily for the Pages Router, for Server Components in the App Router, route protection is typically handled by middleware. If you need to fetch data specifically for an authenticated user within a Server Component and ensure they are logged in, you'd get the session and handle redirection manually if no session exists, or rely on middleware protection.

## Example Code Snippet (Adapted for App Router Context)

The following is the original example code from `frontend/app/ssr/page.jsx`, which uses an older `auth0.getSession()` method. In a modern App Router setup with `@auth0/nextjs-auth0` v3+, you'd use `getSession` imported directly.

```jsx
// app/ssr/page.jsx (Original Example - conceptual adaptation for modern Auth0 SDK)
// Note: This page is a Server Component by default in App Router.
import React from 'react';
// For App Router, you'd import getSession from '@auth0/nextjs-auth0'
// import { getSession } from '@auth0/nextjs-auth0';

// Assuming 'auth0.js' or similar utility was a custom wrapper in the sample.
// For modern SDK, direct import is preferred.
// import { auth0 } from '../../lib/auth0'; // Original import

import Highlight from '../../components/Highlight'; // Assumed custom component

export default async function SSRPage() {
  // Modern way to get session in a Server Component:
  // const session = await getSession();
  // const user = session?.user;

  // Original example's way (assuming auth0.getSession() was a utility):
  // const { user } = await auth0.getSession(); // This line would change

  // Placeholder for user data if session is not available or for demonstration
  let user = { note: "User data would be populated here from Auth0 session in a real protected page." };
  try {
    // const session = await getSession(); // Using modern getSession
    // if (session) {
    //   user = session.user;
    // } else {
    //   user = { message: "No active session found. This page should be protected by middleware." };
    // }
  } catch (error) {
    // console.error("Error fetching session:", error);
    // user = { error: "Failed to fetch session." };
  }


  return (
    <>
      <div className="mb-5" data-testid="ssr">
        <h1 data-testid="ssr-title">Server-side Rendered Page</h1>
        <div data-testid="ssr-text">
          <p>
            This page is rendered on the server. In the Next.js App Router,
            pages are React Server Components by default.
          </p>
          <p>
            To protect routes, you should use Next.js Middleware with{' '}
            <code>withMiddlewareAuthRequired</code> from <code>@auth0/nextjs-auth0</code>.
            If a user is not logged in, the middleware will redirect them to the login page.
          </p>
          <p>
            Inside a Server Component, you can access the user's session using <code>getSession()</code>
            from <code>@auth0/nextjs-auth0</code>.
          </p>
        </div>
      </div>
      <div className="result-block-container" data-testid="ssr-json">
        <div className="result-block">
          <h6 className="muted">User (from server-side session)</h6>
          <Highlight>{JSON.stringify(user, null, 2)}</Highlight>
        </div>
      </div>
    </>
  );
};
```

**Key Changes & Notes for App Router:**

*   **`getSession`:** Use `import { getSession } from '@auth0/nextjs-auth0';` to retrieve the session data within an `async` Server Component.
*   **Middleware for Protection:** Route protection is primarily handled by creating a `middleware.ts` file at the root of your `app` directory (or in specific subdirectories) and using `withMiddlewareAuthRequired`.
*   **No `withPageAuthRequired` for Server Components:** The `withPageAuthRequired` higher-order component is designed for the Pages Router. For Server Components, data fetching and conditional rendering based on the session (if not fully protected by middleware) would be done directly within the component.

This approach allows you to fetch user-specific data on the server and render the page accordingly, benefiting from SEO and potentially faster perceived load times for initial content.