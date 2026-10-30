import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { aboutMeSchema } from "@/config/schemas";
import type { ItemVersion, ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import { useVersionStore } from "@/store/versionStore";
import ProfileEntry from "../ProfileEntry";
import { useProfileSection, type ProfileData } from "../useProfileSection";

// The real save line over a mocked section: About Me's details are rows of its facts table, saved as plain keys.
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));
const mockSection: { active: ProfileItem<ProfileData>[]; drafts: ProfileItem<ProfileData>[] } = { active: [], drafts: [] };
jest.mock("@/hooks/useSection", () => ({
  useSection: () => ({ ...mockSection, isLoading: false, error: undefined, mutate: jest.fn().mockResolvedValue(undefined) }),
}));
jest.mock("@/hooks/useVersionHistory", () => ({
  useBulkVersionHistory: () => ({ data: undefined }),
  revalidateVersionHistory: jest.fn().mockResolvedValue(undefined),
}));

const ABOUT: ProfileData = {
  name: "Maya",
  lastName: "Patel",
  description: "Old summary",
  highlights: [],
  links: [],
  metadata: { details: [{ key: "Notice period", value: "30 days" }, { key: "Visa", value: "EU" }] },
};

const version: ItemVersion<ProfileData> = {
  id: "v1",
  auth0_user_id: "u",
  canonical_id: "about_me-u",
  section_type: "ABOUT_ME",
  version: 1,
  parent_id: null,
  status: "ACTIVE",
  created_by: "USER",
  created_at: "2026-10-20T10:00:00.000Z",
  user_approved: true,
  user_edited: false,
  data: ABOUT,
};

function About() {
  const section = useProfileSection("ABOUT_ME");
  return <ProfileEntry schema={aboutMeSchema as SectionSchema} sectionType="ABOUT_ME" entry={section.entries[0] ?? null} section={section} />;
}

const renderAbout = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <About />
    </ThemeProvider>
  );

beforeEach(() => {
  mockSection.active = [{ version, data: ABOUT }];
});

it("shows About's details as rows of its facts table", () => {
  renderAbout();

  const table = screen.getByRole("table", { name: "Facts" });
  const rows = within(table).getAllByRole("rowheader").map((cell) => cell.textContent);
  expect(rows.slice(0, 2)).toEqual(["Notice period", "Visa"]);
  expect(within(table).getByRole("list", { name: "Notice period in Maya Patel" })).toHaveTextContent("30 days");
  // Notice period is there, so it is not offered again.
  expect(rows.filter((row) => row === "Notice period")).toHaveLength(1);
});

it("writes the details as plain keys on About's next save, even one that only edits the summary", async () => {
  const updateActiveItem = jest.fn().mockResolvedValue({});
  useVersionStore.setState({ updateActiveItem });
  renderAbout();

  fireEvent.click(screen.getByRole("button", { name: /^Professional Summary in Maya Patel: Old summary/ }));
  const summary = screen.getByRole("textbox", { name: "Professional Summary in Maya Patel" });
  fireEvent.change(summary, { target: { value: "New summary" } });
  fireEvent.keyDown(summary, { key: "Enter" });

  await waitFor(() => expect(updateActiveItem).toHaveBeenCalledTimes(1));
  expect(updateActiveItem.mock.calls[0][2]).toMatchObject({
    description: "New summary",
    metadata: { "Notice period": "30 days", Visa: "EU" },
  });
  expect(updateActiveItem.mock.calls[0][2].metadata).not.toHaveProperty("details");
});

it("saves an About edit and a facts change one after another, the second keeping the first", async () => {
  let finishFirst: (value: unknown) => void = () => {};
  const updateActiveItem = jest
    .fn()
    .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)))
    .mockResolvedValue({});
  useVersionStore.setState({ updateActiveItem });
  renderAbout();

  fireEvent.click(screen.getByRole("button", { name: /^Professional Summary in Maya Patel: Old summary/ }));
  const summary = screen.getByRole("textbox", { name: "Professional Summary in Maya Patel" });
  fireEvent.change(summary, { target: { value: "New summary" } });
  fireEvent.keyDown(summary, { key: "Enter" });
  fireEvent.click(screen.getByRole("button", { name: "Remove Visa from Maya Patel" }));

  // The facts save waits for the About save instead of racing it for the next version number.
  await act(async () => {});
  expect(updateActiveItem).toHaveBeenCalledTimes(1);
  await act(async () => finishFirst({}));

  await waitFor(() => expect(updateActiveItem).toHaveBeenCalledTimes(2));
  expect(updateActiveItem.mock.calls[1][2]).toMatchObject({ description: "New summary", metadata: { "Notice period": "30 days" } });
  expect(updateActiveItem.mock.calls[1][2].metadata).not.toHaveProperty("Visa");
  expect(updateActiveItem.mock.calls[1][2].metadata).not.toHaveProperty("details");
});
