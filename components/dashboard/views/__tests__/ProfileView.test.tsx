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
jest.mock("@/components/dashboard/profile/ProfilePhoto", () => ({
  __esModule: true,
  default: () => <section aria-label="Photo" />,
}));
jest.mock("@/components/dashboard/profile/document/useSavedGaps", () => ({
  useSavedGaps: () => ({ gaps: mockGaps, error: mockGapsError, retry: jest.fn() }),
}));
jest.mock("@/components/dashboard/profile/document/GapsPanel", () => ({
  __esModule: true,
  default: ({ id, error }: { id: string; error?: Error }) => <section id={id} aria-label="Gaps">{error?.message}</section>,
}));
// The real layout, with the outline it was given kept for the test to read.
let mockOutline: Array<{ id: string; pending?: number }> = [];
jest.mock("@/components/ui/patterns/DocumentLayout", () => {
  const Actual = jest.requireActual("@/components/ui/patterns/DocumentLayout").default;
  return {
    __esModule: true,
    default: (props: { outline: Array<{ id: string; pending?: number }> }) => {
      mockOutline = props.outline;
      return <Actual {...props} />;
    },
  };
});
// Each section stands in with its id and reports two entries, three suggestions pending in Experience.
jest.mock("@/components/dashboard/profile/document/ProfileSection", () => ({
  __esModule: true,
  default: function MockSection({ id, onCount }: { id: string; onCount?: (count: number, pending: number) => void }) {
    useEffect(() => onCount?.(2, id === "profile-experience" ? 3 : 0), [id, onCount]);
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
      ["#profile-experience", "Experience32"],
      ["#profile-education", "Education2"],
      ["#profile-skills-summary", "Skills Summary2"],
      ["#profile-skills", "Skills2"],
      ["#profile-certifications", "Certifications2"],
      ["#profile-projects", "Projects2"],
      ["#profile-publications", "Publications2"],
      ["#profile-awards", "Awards & Honors2"],
      ["#profile-volunteer", "Volunteer Experience2"],
    ]);
    // About's facts table holds the details: there is no Details section any more.
    expect(screen.queryByRole("region", { name: "Details" })).not.toBeInTheDocument();
  });

  it("puts the photo panel above the About section", () => {
    renderView();

    const photo = screen.getByRole("region", { name: "Photo" });
    const about = screen.getByRole("region", { name: "profile-about" });
    expect(photo.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("gives the outline each section's pending suggestion count", () => {
    renderView();

    const pending = Object.fromEntries(mockOutline.map((item) => [item.id, item.pending]));
    expect(pending["profile-experience"]).toBe(3);
    expect(pending["profile-education"]).toBe(0);
    expect(pending["profile-about"]).toBe(0);
    // Rendered as a dot and the number next to the label, before the entry count.
    expect(screen.getByRole("img", { name: "3 suggestions" })).toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(1);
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
