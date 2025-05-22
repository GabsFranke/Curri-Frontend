# Client-Side Rendering (CSR) Example with Auth0

This document explains how to create a Client-Side Rendered (CSR) page in Next.js and protect it using Auth0.

## Protecting a CSR Page

You can protect a client-side rendered page by wrapping its default export with `withPageAuthRequired` from `@auth0/nextjs-auth0`. This ensures that only logged-in users can access the page. If a logged-out user attempts to access it, they will be redirected to the Auth0 login page.

## Accessing User Profile

On a protected CSR page, you can access the user's profile information using the `useUser` hook, also provided by `@auth0/nextjs-auth0`.

**Important:** The `useUser` hook relies on the `UserProvider` Context Provider. You need to ensure that your custom App Component (e.g., in `app/layout.jsx` or a similar root layout file) is wrapped with `<UserProvider>`.

Alternatively, the user profile can be fetched by making an API call to the `/api/auth/me` endpoint (provided by `@auth0/nextjs-auth0`).

## Example Code Snippet

The following is an example of a simple CSR page. Note the `'use client';` directive at the top, which is necessary for client components in Next.js App Router.

```jsx
// app/csr/page.jsx (Original Example)
'use client';

import React from 'react';
// Import withPageAuthRequired and useUser if you were to implement protection and user access
// import { useUser } from '@auth0/nextjs-auth0/client';
// import { withPageAuthRequired } from '@auth0/nextjs-auth0/client';

export default function CSRPage() {
  // If protected and accessing user:
  // const { user, error, isLoading } = useUser();

  // if (isLoading) return <div>Loading...</div>;
  // if (error) return <div>{error.message}</div>;

  return (
    <>
      <div className="mb-5" data-testid="csr">
        <h1 data-testid="csr-title">Client-side Rendered Page</h1>
        <div data-testid="csr-text">
          <p>
            You can protect a client-side rendered page by wrapping it with <code>withPageAuthRequired</code>. Only
            logged in users will be able to access it. If the user is logged out, they will be redirected to the login
            page instead.
          </p>
          <p>
            Use the <code>useUser</code> hook to access the user profile from protected client-side rendered pages. The{' '}
            <code>useUser</code> hook relies on the <code>UserProvider</code> Context Provider, so you need to wrap your
            custom <a href="https://nextjs.org/docs/advanced-features/custom-app">App Component</a> with it.
          </p>
          <p>
            You can also fetch the user profile by calling the <code>/auth/profile</code> API route.
          </p>
        </div>
      </div>
    </>
  );
};

// To protect this page, you would typically export it like this:
// export default withPageAuthRequired(CSRPage);
```

This example demonstrates a basic CSR page structure. For actual protection and user data access, you would uncomment and use the `@auth0/nextjs-auth0/client` imports.