"use client";

import React, { useEffect } from "react";
import { logError } from "@/lib/logger";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * The last error page, for an error in the root layout itself. It replaces
 * that layout, so it renders its own html and body, without the app's theme
 * or navbar: plain styles in the system's colors (light or dark, as the
 * device is set), Try again, and a link home (a full page load).
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    logError("Global error page shown", error);
  }, [error]);

  return (
    <html lang="en" style={{ colorScheme: "light dark" }}>
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          backgroundColor: "Canvas",
          color: "CanvasText",
        }}
      >
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            padding: 16,
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: 0, fontSize: 24 }}>Something went wrong</h1>
          <p style={{ margin: 0 }}>Please try again in a moment.</p>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <button type="button" onClick={reset} style={{ font: "inherit", padding: "8px 16px", cursor: "pointer" }}>
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load: the app's own navigation may be what failed */}
            <a href="/" style={{ color: "LinkText" }}>
              Go to the home page
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
