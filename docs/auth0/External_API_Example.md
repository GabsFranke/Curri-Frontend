# Calling External APIs from Next.js Frontend with Auth0

This document explains how to call an external API from a Next.js client-side component, including sending an Auth0 access token for authorization.

## Scenario

The example demonstrates a page that allows the user to "ping" an external API. This API is expected to be secured and require a valid Auth0 access token.

## Key Concepts

1.  **Fetching Data Client-Side:** The API call is made from a client component (`'use client';`).
2.  **Access Token:** To call a secured API, an Auth0 access token is required. This token needs to be retrieved and included in the `Authorization` header of the API request. The `@auth0/nextjs-auth0/client` library provides hooks like `getAccessTokenSilently` or `getAccessTokenWithPopup` for this, or the token can be accessed via a Next.js API route that wraps the Auth0 session.
3.  **API Endpoint:** The example calls a local API endpoint (`/api/shows`), which in the original sample project was a Next.js API route proxying to a separate Express server. In a real application, this would be the URL of your protected backend API (e.g., your NestJS backend).
4.  **State Management:** The component manages `isLoading`, `response`, and `error` states to provide feedback to the user during the API call lifecycle.

## Example Code Snippet

The following is the original example code from `frontend/app/external/page.jsx`.

```jsx
// app/external/page.jsx (Original Example)
'use client';

import React, { useState } from 'react';
import { Button } from 'reactstrap'; // Will be replaced by MUI

import Loading from '../../components/Loading'; // Assumed to be a custom component
import ErrorMessage from '../../components/ErrorMessage'; // Assumed to be a custom component
import Highlight from '../../components/Highlight'; // Assumed to be a custom component for syntax highlighting

export default function External() {
  const [state, setState] = useState({ isLoading: false, response: undefined, error: undefined });

  // Note: In a real application with Auth0, you'd use getAccessTokenSilently here.
  // const { getAccessTokenSilently } = useAuth0(); // Or from @auth0/nextjs-auth0/client

  const callApi = async () => {
    setState(previous => ({ ...previous, isLoading: true }));

    try {
      // const token = await getAccessTokenSilently(); // Get the token

      const response = await fetch('/api/shows', {
        // headers: {
        //   Authorization: `Bearer ${token}` // Include the token
        // }
      });
      const data = await response.json();

      setState(previous => ({ ...previous, response: data, error: undefined }));
    } catch (error) {
      setState(previous => ({ ...previous, response: undefined, error }));
    } finally {
      setState(previous => ({ ...previous, isLoading: false }));
    }
  };

  const handle = (event, fn) => {
    event.preventDefault();
    fn();
  };

  const { isLoading, response, error } = state;

  return (
    <>
      <div className="mb-5" data-testid="external">
        <h1 data-testid="external-title">External API</h1>
        <div data-testid="external-text">
          <p className="lead">Ping an external API by clicking the button below</p>
          <p>
            This will call a local API on port 3001 that would have been started if you run <code>npm run dev</code>.
          </p>
          <p>
            An access token is sent as part of the request's <code>Authorization</code> header and the API will validate
            it using the API's audience value. The audience is the identifier of the API that you want to call (see{' '}
            <a href="https://auth0.com/docs/get-started/dashboard/tenant-settings#api-authorization-settings">
              API Authorization Settings
            </a>{' '}
            for more info).
          </p>
        </div>
        <Button color="primary" className="mt-5" onClick={e => handle(e, callApi)} data-testid="external-action">
          Ping API
        </Button>
      </div>
      <div className="result-block-container">
        {isLoading && <Loading />}
        {(error || response) && (
          <div className="result-block" data-testid="external-result">
            <h6 className="muted">Result</h6>
            {error && <ErrorMessage>{error.message}</ErrorMessage>}
            {response && <Highlight>{JSON.stringify(response, null, 2)}</Highlight>}
          </div>
        )}
      </div>
    </>
  );
}
```

**Important Considerations for Real Implementation:**

*   **Access Token Retrieval:** The commented-out lines show where you would typically use `getAccessTokenSilently` (or a similar method from `@auth0/nextjs-auth0/client`) to get the access token. This hook should be called within an `Auth0Provider` context (usually set up in your root layout).
*   **Error Handling:** The example includes basic error handling. Robust applications should provide more specific error messages and potentially retry mechanisms.
*   **API Client Abstraction:** For larger applications, it's recommended to abstract API calls into a dedicated service (like the `apiClient.ts` mentioned in the project's design documents), which can centrally manage token attachment, base URLs, and error handling.
*   **Dependencies:** The original example uses `reactstrap` for the Button and custom components like `Loading`, `ErrorMessage`, `Highlight`. These would be replaced with MUI components or other preferred solutions in the refactored project.