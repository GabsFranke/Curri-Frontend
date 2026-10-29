import React, { useEffect } from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ProfileView from "../ProfileView";

let mockGaps: Array<{ text: string; kind: "must" | "nice"; count: number; jobs: [] }> = [];
let mockGapsError: Error | undefined;

jest.mock("@auth0/nextjs-auth0", () => ({ useUser: () => ({ user: { name: "Maya Patel" }, isLoading: false }) }));
jest.mock("@/components/dashboard/profile/ProfilePdfImportButton", () => ({
  __esModule: true,
  default: () => <button type="button">Import from a PDF</button>,
}));
jest.mock("@/components/dashboard/profile/document/useSavedGaps", () => ({
  useSavedGaps: () => ({ gaps: mockGaps, error: mockGapsError, retry: jest.fn() }),
}));
jest.mock("@/components/dashboard/profile/document/GapsPanel", () => ({
  __esModule: true,
  default: ({ id, error }: { id: string; error?: Error }) => <section id={id} aria-label="Gaps">{error?.message}</section>,
}));
// Each section stands in with its id and reports two entries.
jest.mock("@/components/dashboard/profile/document/ProfileSection", () => ({
  __esModule: true,
  default: function MockSection({ id, onCount }: { id: string; onCount?: (count: number) => void }) {
    useEffect(() => onCount?.(2), [onCount]);
    return <section id={id} aria-label={id} />;
  },
}));
jest.mock("@/components/dashboard/profile/document/ProfileDetails", () => ({
  __esModule: true,
  default: function MockDetails({ id, onCount }: { id: string; onCount?: (count: number) => void }) {
    useEffect(() => onCount?.(1), [onCount]);
    return <section id={id} aria-label={id} />;
  },
}));

const renderView = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ProfileView />
    </ThemeProvider>
  );

describe("ProfileView", () => {
  beforeEach(() => {
    mockGaps = [];
    mockGapsError = undefined;
  });

  it("shows the profile as one document with an outline of its sections and their counts", () => {
    renderView();

    expect(screen.getByRole("heading", { name: "Your profile" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import from a PDF" })).toBeInTheDocument();
    const outline = within(screen.getByRole("navigation", { name: "Outline" }));
    const links = outline.getAllByRole("link").map((link) => [link.getAttribute("href"), link.textContent]);
    expect(links).toEqual([
      ["#profile-about", "About"],
      ["#profile-experience", "Experience2"],
      ["#profile-education", "Education2"],
      ["#profile-skills-summary", "Skills Summary2"],
      ["#profile-skills", "Skills2"],
      ["#profile-certifications", "Certifications2"],
      ["#profile-projects", "Projects2"],
      ["#profile-publications", "Publications2"],
      ["#profile-awards", "Awards & Honors2"],
      ["#profile-volunteer", "Volunteer Experience2"],
      ["#profile-details", "Details1"],
    ]);
  });

  it("adds the gaps panel and its outline link when saved jobs ask for something missing", () => {
    mockGaps = [{ text: "Node.js", kind: "must", count: 2, jobs: [] }];
    renderView();

    expect(screen.getByRole("region", { name: "Gaps" })).toBeInTheDocument();
    const gapsLink = screen.getAllByRole("link").find((link) => link.getAttribute("href") === "#profile-gaps");
    expect(gapsLink).toHaveTextContent("Gaps1");
  });

  it("keeps the gaps panel, with its error, when the gaps did not load", () => {
    mockGapsError = new Error("Network Error");
    renderView();

    expect(screen.getByRole("region", { name: "Gaps" })).toHaveTextContent("Network Error");
  });
});
