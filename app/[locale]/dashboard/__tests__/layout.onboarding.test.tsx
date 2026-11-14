/**
 * A new user meets one modal at a time: the terms first and alone, the
 * tutorial right after Accept. A user who already accepted gets the
 * tutorial and no terms. A failed consent check shows no terms and still
 * lets the tutorial start.
 */

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import DashboardLayout from "../layout";

const mockGetConsentStatus = jest.fn();
const mockAcceptConsent = jest.fn();

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard/my-cvs" }));
// The layout lazy-loads the tutorial: here the orchestrator renders at once.
jest.mock("next/dynamic", () => (loader: () => Promise<unknown>) =>
  String(loader).includes("TutorialOrchestrator")
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      require("@/components/dashboard/tutorial/TutorialOrchestrator").default
    : function Nothing() {
        return null;
      }
);
// A stand-in that shows its modal as the real one does: only once `ready`.
jest.mock("@/components/dashboard/tutorial/TutorialOrchestrator", () => ({
  __esModule: true,
  default: ({ ready }: { ready: boolean }) => (ready ? <div role="dialog" aria-label="Tutorial" /> : null),
}));
jest.mock("@auth0/nextjs-auth0/client", () => ({
  useUser: () => ({ user: { sub: "auth0|1" }, isLoading: false }),
}));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ getConsentStatus: mockGetConsentStatus, acceptConsent: mockAcceptConsent }),
}));
jest.mock("@/components/dashboard/shell/DashboardNav", () =>
  function DashboardNav() {
    return <nav aria-label="Main" />;
  }
);
jest.mock("@/components/dashboard/shell/DashboardTopBar", () =>
  function DashboardTopBar() {
    return <header>Top bar</header>;
  }
);
jest.mock("@/components/dashboard/shell/MobileBottomNav", () =>
  function MobileBottomNav() {
    return <nav aria-label="Bottom" />;
  }
);

const renderLayout = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <DashboardLayout>
        <p>Dashboard view</p>
      </DashboardLayout>
    </ThemeProvider>
  );

const termsModal = () => screen.queryByRole("dialog", { name: "Welcome to Curri!" });
const tutorialModal = () => screen.queryByRole("dialog", { name: "Tutorial" });

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  mockAcceptConsent.mockResolvedValue(undefined);
});

describe("DashboardLayout onboarding", () => {
  it("shows the terms alone for a new user, then the tutorial after Accept", async () => {
    mockGetConsentStatus.mockResolvedValue({ hasAcceptedConsent: false });
    renderLayout();

    expect(await screen.findByRole("dialog", { name: "Welcome to Curri!" })).toBeInTheDocument();
    expect(tutorialModal()).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: /Terms of Service/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Policy/ }));
    fireEvent.click(screen.getByRole("button", { name: "Accept and Continue" }));

    await waitFor(() => expect(tutorialModal()).toBeInTheDocument());
    expect(mockAcceptConsent).toHaveBeenCalledTimes(1);
  });

  it("keeps the tutorial waiting while saving the terms fails", async () => {
    mockGetConsentStatus.mockResolvedValue({ hasAcceptedConsent: false });
    mockAcceptConsent.mockRejectedValue(new Error("offline"));
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    renderLayout();

    await screen.findByRole("dialog", { name: "Welcome to Curri!" });
    fireEvent.click(screen.getByRole("checkbox", { name: /Terms of Service/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Policy/ }));
    fireEvent.click(screen.getByRole("button", { name: "Accept and Continue" }));

    expect(await screen.findByText("Failed to save your consent. Please try again.")).toBeInTheDocument();
    expect(termsModal()).toBeInTheDocument();
    expect(tutorialModal()).not.toBeInTheDocument();
  });

  it("opens the tutorial with no terms for a user who already accepted", async () => {
    mockGetConsentStatus.mockResolvedValue({ hasAcceptedConsent: true });
    renderLayout();

    await waitFor(() => expect(tutorialModal()).toBeInTheDocument());
    expect(termsModal()).not.toBeInTheDocument();
  });

  it("waits for the consent check before starting the tutorial", async () => {
    let resolveCheck: (value: { hasAcceptedConsent: boolean }) => void = () => undefined;
    mockGetConsentStatus.mockReturnValue(new Promise((resolve) => (resolveCheck = resolve)));
    renderLayout();

    expect(screen.getByText("Dashboard view")).toBeInTheDocument();
    expect(tutorialModal()).not.toBeInTheDocument();

    resolveCheck({ hasAcceptedConsent: true });
    await waitFor(() => expect(tutorialModal()).toBeInTheDocument());
  });

  it("starts the tutorial, without the terms, when the consent check fails", async () => {
    mockGetConsentStatus.mockRejectedValue(new Error("offline"));
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    renderLayout();

    await waitFor(() => expect(tutorialModal()).toBeInTheDocument());
    expect(termsModal()).not.toBeInTheDocument();
  });
});
