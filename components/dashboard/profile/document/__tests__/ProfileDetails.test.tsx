import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ProfileDetails from "../ProfileDetails";
import type { ProfileData, ProfileEntryState } from "../useProfileSection";

const ABOUT: ProfileData = {
  name: "Maya",
  lastName: "Patel",
  metadata: {
    skills: ["React"],
    details: [
      { key: "Work authorization", value: "EU citizen" },
      { key: "Notice period", value: "30 days" },
    ],
  },
};

const mockEntry: ProfileEntryState = {
  canonicalId: "about_me-1",
  active: {
    version: {
      id: "v1",
      auth0_user_id: "user-1",
      canonical_id: "about_me-1",
      section_type: "ABOUT_ME",
      version: 1,
      parent_id: null,
      status: "ACTIVE",
      created_by: "USER",
      created_at: "2026-10-20T10:00:00.000Z",
      user_approved: true,
      user_edited: false,
      data: ABOUT,
    },
    data: ABOUT,
  },
  drafts: [],
  versions: [],
};

const mockSave = jest.fn();
jest.mock("../useProfileSection", () => ({
  useProfileSection: () => ({ entries: [mockEntry], save: mockSave, isLoading: false, error: undefined }),
}));

const renderDetails = (onCount = jest.fn()) => {
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ProfileDetails sectionType="ABOUT_ME" id="profile-details" onCount={onCount} />
    </ThemeProvider>
  );
  return onCount;
};

const savedMetadata = () => (mockSave.mock.calls.at(-1)?.[1] as ProfileData).metadata as Record<string, unknown>;

beforeEach(() => {
  mockSave.mockReset().mockResolvedValue(undefined);
});

describe("ProfileDetails", () => {
  it("lists the details and reports how many there are", () => {
    const onCount = renderDetails();

    expect(screen.getByRole("heading", { name: "Details" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Detail 1 value: EU citizen/ })).toBeInTheDocument();
    expect(onCount).toHaveBeenCalledWith(2);
  });

  it("drops a row whose value is cleared instead of saving it blank, and keeps the other metadata", async () => {
    renderDetails();

    fireEvent.click(screen.getByRole("button", { name: /^Detail 2 value: 30 days/ }));
    const input = screen.getByRole("textbox", { name: "Detail 2 value" });
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0]).toBe(mockEntry);
    expect(savedMetadata()).toEqual({ skills: ["React"], details: [{ key: "Work authorization", value: "EU citizen" }] });
  });

  it("adds a detail once it has a name and a value", async () => {
    renderDetails();

    fireEvent.click(screen.getByRole("button", { name: "Add a detail" }));
    const key = screen.getByRole("textbox", { name: "New detail name" });
    fireEvent.change(key, { target: { value: "Languages" } });
    fireEvent.keyDown(key, { key: "Enter" });
    expect(mockSave).not.toHaveBeenCalled();

    const value = screen.getByRole("textbox", { name: "New detail value" });
    fireEvent.change(value, { target: { value: "English, Spanish" } });
    fireEvent.keyDown(value, { key: "Enter" });

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(savedMetadata().details).toEqual([
      { key: "Work authorization", value: "EU citizen" },
      { key: "Notice period", value: "30 days" },
      { key: "Languages", value: "English, Spanish" },
    ]);
  });

  it("saves nothing when a new detail is left without a value", () => {
    renderDetails();

    fireEvent.click(screen.getByRole("button", { name: "Add a detail" }));
    const key = screen.getByRole("textbox", { name: "New detail name" });
    fireEvent.change(key, { target: { value: "Languages" } });
    fireEvent.keyDown(key, { key: "Enter" });
    fireEvent.keyDown(screen.getByRole("textbox", { name: "New detail value" }), { key: "Escape" });

    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.queryByText("Languages")).not.toBeInTheDocument();
  });

  it("removes a row", async () => {
    renderDetails();

    fireEvent.click(screen.getByRole("button", { name: "Remove Work authorization" }));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(savedMetadata().details).toEqual([{ key: "Notice period", value: "30 days" }]);
  });

  it("shows a rejected save's message", async () => {
    mockSave.mockRejectedValue(new Error("Invalid metadata. metadata.details.0.key: String must contain at most 50 character(s)"));
    renderDetails();

    fireEvent.click(screen.getByRole("button", { name: "Remove Notice period" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid metadata. metadata.details.0.key");
  });
});
