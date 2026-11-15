/**
 * The checkout script (Lemon.js) loads only where a checkout opens: the pricing page and the billing page.
 * The layout sets the translator of server error codes, from the site language's messages.
 */

import React from "react";
import { render } from "@testing-library/react";
import RootLayoutClient from "../RootLayoutClient";
import { translatedApiError } from "@/lib/api/errorMessages";

let mockPathname = "/";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

jest.mock("@auth0/nextjs-auth0", () => ({ Auth0Provider: ({ children }: { children?: React.ReactNode }) => <>{children}</> }));
jest.mock("../../../components/error-boundary", () => ({ __esModule: true, default: ({ children }: { children?: React.ReactNode }) => <>{children}</> }));
jest.mock("../../../components/ThemeRegistry", () => ({ __esModule: true, default: ({ children }: { children?: React.ReactNode }) => <>{children}</> }));
jest.mock("../../../components/providers/SwrProvider", () => ({ __esModule: true, default: ({ children }: { children?: React.ReactNode }) => <>{children}</> }));
jest.mock("../../../components/common/Toast", () => ({ ToastViewport: ({ children }: { children?: React.ReactNode }) => <>{children}</> }));
jest.mock("../../../components/layout/Navbar", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../components/layout/Footer", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../components/common/GlobalSnackbar", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../components/common/CookieConsent", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../components/common/WebVitals", () => ({ __esModule: true, default: () => null }));

const lemonScript = () => document.querySelector('script[src="https://app.lemonsqueezy.com/js/lemon.js"]');

describe("RootLayoutClient checkout script", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it.each(["/", "/blog", "/dashboard/profile", "/jobs"])("does not load Lemon.js on %s", (pathname) => {
    mockPathname = pathname;
    render(<RootLayoutClient>page</RootLayoutClient>);

    expect(lemonScript()).toBeNull();
  });

  it.each(["/pricing", "/dashboard/billing"])("loads Lemon.js on %s", (pathname) => {
    mockPathname = pathname;
    render(<RootLayoutClient>page</RootLayoutClient>);

    expect(lemonScript()).not.toBeNull();
  });

  it("loads it when a client-side navigation reaches the pricing page", () => {
    mockPathname = "/";
    const view = render(<RootLayoutClient>page</RootLayoutClient>);
    expect(lemonScript()).toBeNull();

    mockPathname = "/pricing";
    view.rerender(<RootLayoutClient>page</RootLayoutClient>);

    expect(lemonScript()).not.toBeNull();
  });
});

describe("RootLayoutClient server error messages", () => {
  const body = (inner: unknown) => ({ message: inner });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("translates a coded error with its params while mounted, in English the server's own text", () => {
    const view = render(<RootLayoutClient>page</RootLayoutClient>);

    expect(translatedApiError(body({ code: "CV_CHANGED_ELSEWHERE" }))).toBe("This CV changed elsewhere.");
    expect(translatedApiError(body({ code: "SAVED_SEARCHES_LIMIT", params: { maxSavedSearches: 20 } }))).toBe(
      "You can keep at most 20 saved searches. Delete one to save another."
    );
    expect(translatedApiError(body({ code: "DRAFT_EMPTY", params: { variant: "save" } }))).toBe(
      "Add at least one search query before saving the search."
    );
    expect(translatedApiError(body({ code: "DRAFT_EMPTY", params: { variant: "search" } }))).toBe(
      "Add at least one search query before searching."
    );

    view.unmount();
    expect(translatedApiError(body({ code: "CV_CHANGED_ELSEWHERE" }))).toBeUndefined();
  });

  it("has nothing for a code with no message, or one whose params are missing", () => {
    render(<RootLayoutClient>page</RootLayoutClient>);

    expect(translatedApiError(body({ code: "TEMPLATE_RENDER_FAILED" }))).toBeUndefined();
    expect(translatedApiError(body({ code: "SAVED_SEARCHES_LIMIT" }))).toBeUndefined();
  });
});
