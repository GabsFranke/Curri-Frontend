import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { aboutMeSchema, experienceSchema, skillsSchema } from "@/config/schemas";
import type { ItemVersion, ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import ProfileSection from "../ProfileSection";
import type { ProfileChange, ProfileData, ProfileEntryState } from "../useProfileSection";

jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));
jest.mock("../../skills/SkillsSection", () => ({
  // The Skills section leaves its load error to this section.
  SkillsSection: ({ error }: { error?: Error }) => (error ? null : <div>Skills list</div>),
}));

const item = (id: string, canonicalId: string, status: "ACTIVE" | "DRAFT", data: ProfileData): ProfileItem<ProfileData> => {
  const version: ItemVersion<ProfileData> = {
    id,
    auth0_user_id: "u",
    canonical_id: canonicalId,
    section_type: "EXPERIENCE",
    version: 1,
    parent_id: null,
    status,
    created_by: status === "DRAFT" ? "AGENT" : "USER",
    created_at: "2026-10-20T10:00:00.000Z",
    user_approved: status === "ACTIVE",
    user_edited: false,
    data,
  };
  return { version, data };
};

const entryOf = (canonicalId: string, data: ProfileData): ProfileEntryState => ({
  canonicalId,
  active: item(`v-${canonicalId}`, canonicalId, "ACTIVE", data),
  drafts: [],
  versions: [],
});

const ROLE_A = entryOf("experience-a", { job_title: "Designer", company_name: "Acme", highlights: [] });
const ROLE_B = entryOf("experience-b", { job_title: "Developer", company_name: "Bloom", highlights: [] });

const makeSection = (overrides: Record<string, unknown> = {}) => ({
  entries: [ROLE_A, ROLE_B],
  activeItems: [ROLE_A.active!, ROLE_B.active!],
  draftItems: [] as ProfileItem<ProfileData>[],
  isLoading: false,
  error: undefined as Error | undefined,
  refresh: jest.fn().mockResolvedValue(undefined),
  save: jest.fn().mockResolvedValue("experience-new"),
  remove: jest.fn().mockResolvedValue(undefined),
  accept: jest.fn(),
  undo: jest.fn(),
  reviseDraft: jest.fn(),
  restore: jest.fn(),
  acceptAll: jest.fn().mockResolvedValue(undefined),
  undoAll: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

let mockSection = makeSection();
jest.mock("../useProfileSection", () => ({ useProfileSection: () => mockSection }));

const view = (schema: SectionSchema = experienceSchema as SectionSchema) => (
  <ThemeProvider theme={createAppTheme()}>
    <ProfileSection sectionType="EXPERIENCE" schema={schema} id="profile-experience" addLabel="Add a role" />
  </ThemeProvider>
);

beforeEach(() => {
  mockSection = makeSection();
  Element.prototype.scrollIntoView = jest.fn();
});

describe("ProfileSection", () => {
  it("opens a new entry on Add without saving anything until something is typed", async () => {
    render(view());

    fireEvent.click(screen.getByRole("button", { name: "Add a role" }));

    const title = screen.getByRole("textbox", { name: "Job Title in Work Experience" });
    expect(title).toHaveFocus();
    expect(mockSection.save).not.toHaveBeenCalled();

    fireEvent.change(title, { target: { value: "Lead" } });
    fireEvent.keyDown(title, { key: "Enter" });

    await waitFor(() => expect(mockSection.save).toHaveBeenCalledTimes(1));
    const [entry, change, key] = mockSection.save.mock.calls[0] as [ProfileEntryState | null, ProfileChange, string];
    expect(entry).toBeNull();
    expect(typeof key).toBe("string");
    // The new entry's first save carries every field, the empty ones with their empty values.
    expect(change({})).toMatchObject({ job_title: "Lead", company_name: "", highlights: [], display_order: 0 });
  });

  it("takes the new entry away on Escape with nothing typed, focus back on Add", () => {
    render(view());

    fireEvent.click(screen.getByRole("button", { name: "Add a role" }));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Job Title in Work Experience" }), { key: "Escape" });

    expect(screen.queryByRole("article", { name: "Work Experience" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a role" })).toHaveFocus();
    expect(mockSection.save).not.toHaveBeenCalled();
  });

  it("keeps the saved new entry first, under its own name", async () => {
    const { rerender } = render(view());

    fireEvent.click(screen.getByRole("button", { name: "Add a role" }));
    const title = screen.getByRole("textbox", { name: "Job Title in Work Experience" });
    fireEvent.change(title, { target: { value: "Lead" } });
    fireEvent.keyDown(title, { key: "Enter" });
    await waitFor(() => expect(mockSection.save).toHaveBeenCalled());

    const created = entryOf("experience-new", { job_title: "Lead", company_name: "", highlights: [] });
    mockSection = makeSection({ entries: [ROLE_A, ROLE_B, created], activeItems: [ROLE_A.active, ROLE_B.active, created.active] });
    rerender(view());

    const articles = screen.getAllByRole("article");
    expect(articles.map((article) => article.getAttribute("aria-label"))).toEqual(["Lead", "Designer, Acme", "Developer, Bloom"]);
  });

  it("moves focus to the entry now in a deleted entry's place", async () => {
    const { rerender } = render(view());

    fireEvent.click(screen.getByRole("button", { name: "More for Designer, Acme" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    await waitFor(() => expect(mockSection.remove).toHaveBeenCalledWith(ROLE_A));
    mockSection = makeSection({ entries: [ROLE_B], activeItems: [ROLE_B.active] });
    rerender(view());

    await waitFor(() => expect(screen.getByRole("article", { name: "Developer, Bloom" })).toHaveFocus());
  });

  describe("with several of Curri's suggestions", () => {
    const withDrafts = () =>
      makeSection({
        draftItems: [
          item("d1", "experience-a", "DRAFT", { job_title: "Senior Designer", company_name: "Acme" }),
          item("d2", "experience-c", "DRAFT", { job_title: "Writer", company_name: "Zine" }),
        ],
      });

    it("asks before Undo all deletes them, inline", async () => {
      mockSection = withDrafts();
      render(view());

      expect(screen.getByText("Suggested by Curri: 1 new, 1 change")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Undo all" }));
      const confirm = screen.getByRole("group", { name: "Undo all 2 suggestions?" });
      expect(mockSection.undoAll).not.toHaveBeenCalled();

      fireEvent.click(within(confirm).getByRole("button", { name: "Undo all" }));
      await waitFor(() => expect(mockSection.undoAll).toHaveBeenCalledTimes(1));
    });

    it("Keep closes the confirm without undoing anything", () => {
      mockSection = withDrafts();
      render(view());

      fireEvent.click(screen.getByRole("button", { name: "Undo all" }));
      fireEvent.click(screen.getByRole("button", { name: "Keep" }));

      expect(screen.queryByRole("group", { name: "Undo all 2 suggestions?" })).not.toBeInTheDocument();
      expect(mockSection.undoAll).not.toHaveBeenCalled();
    });

    it("runs Accept all once while it is busy", async () => {
      let finish: () => void = () => {};
      mockSection = withDrafts();
      mockSection.acceptAll.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
      render(view());

      const acceptAll = screen.getByRole("button", { name: "Accept all" });
      fireEvent.click(acceptAll);
      fireEvent.click(acceptAll);

      expect(mockSection.acceptAll).toHaveBeenCalledTimes(1);
      expect(acceptAll).toBeDisabled();
      expect(screen.getByRole("button", { name: "Undo all" })).toBeDisabled();
      await act(async () => finish());
      expect(acceptAll).not.toBeDisabled();
    });
  });

  describe("suggestions chip", () => {
    const draftOf = (id: string, canonicalId: string, data: ProfileData) => item(id, canonicalId, "DRAFT", data);
    const SUGGESTED_B = draftOf("d-b", "experience-b", { job_title: "Lead Developer", company_name: "Bloom" });
    const SUGGESTED_C = draftOf("d-c", "experience-c", { job_title: "Writer", company_name: "Zine" });
    const ROLE_B_CHANGED: ProfileEntryState = { ...ROLE_B, drafts: [SUGGESTED_B] };
    const PROPOSED_C: ProfileEntryState = { canonicalId: "experience-c", active: null, drafts: [SUGGESTED_C], versions: [] };

    const oneSuggestion = () => makeSection({ entries: [ROLE_A, ROLE_B_CHANGED], draftItems: [SUGGESTED_B] });
    const twoSuggestions = () => makeSection({ entries: [ROLE_A, ROLE_B_CHANGED, PROPOSED_C], draftItems: [SUGGESTED_B, SUGGESTED_C] });

    it("counts the pending suggestions in the heading, in the singular and the plural, and is absent at 0", () => {
      const { rerender } = render(view());
      expect(screen.queryByRole("button", { name: /suggestion/ })).not.toBeInTheDocument();

      mockSection = oneSuggestion();
      rerender(view());
      expect(screen.getByRole("button", { name: "1 suggestion in Work Experience, show the first" })).toHaveTextContent("1 suggestion");

      // A proposed new entry (only a draft) counts too.
      mockSection = twoSuggestions();
      rerender(view());
      expect(screen.getByRole("button", { name: "2 suggestions in Work Experience, show the first" })).toHaveTextContent("2 suggestions");
    });

    it("scrolls to the first pending entry and focuses it", () => {
      mockSection = twoSuggestions();
      render(view());

      fireEvent.click(screen.getByRole("button", { name: "2 suggestions in Work Experience, show the first" }));

      const first = document.querySelector<HTMLElement>("[data-suggested]");
      expect(first).toHaveFocus();
      expect(first).toHaveAccessibleName(/Developer/);
      const scroll = Element.prototype.scrollIntoView as jest.Mock;
      expect(scroll).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
      expect(scroll.mock.contexts[0]).toBe(first);
    });

    it("scrolls without animation when the user prefers reduced motion", () => {
      window.matchMedia = jest.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
      try {
        mockSection = oneSuggestion();
        render(view());

        fireEvent.click(screen.getByRole("button", { name: /show the first/ }));

        expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
      } finally {
        // jsdom has no matchMedia of its own.
        Reflect.deleteProperty(window, "matchMedia");
      }
    });

    it("drops the count as suggestions are accepted, and the chip at 0", () => {
      mockSection = twoSuggestions();
      const { rerender } = render(view());

      const first = document.querySelector<HTMLElement>("[data-suggested]") as HTMLElement;
      fireEvent.click(within(first).getByRole("button", { name: "Accept" }));
      expect(mockSection.accept).toHaveBeenCalledTimes(1);

      mockSection = makeSection({ entries: [ROLE_A, ROLE_B, PROPOSED_C], draftItems: [SUGGESTED_C] });
      rerender(view());
      expect(screen.getByRole("button", { name: "1 suggestion in Work Experience, show the first" })).toBeInTheDocument();

      mockSection = makeSection();
      rerender(view());
      expect(screen.queryByRole("button", { name: /suggestion/ })).not.toBeInTheDocument();
    });

    it("counts pending skills, and reports the count to the outline", () => {
      const onCount = jest.fn();
      mockSection = makeSection({
        draftItems: [draftOf("d-1", "skill-go", { skill_name: "Go" }), draftOf("d-2", "skill-rust", { skill_name: "Rust" })],
      });
      render(
        <ThemeProvider theme={createAppTheme()}>
          <ProfileSection sectionType="SKILLS" schema={skillsSchema as SectionSchema} id="profile-skills" onCount={onCount} />
        </ThemeProvider>
      );

      expect(screen.getByRole("button", { name: "2 suggestions in Skills, show the first" })).toBeInTheDocument();
      expect(onCount).toHaveBeenLastCalledWith(2, 2);
    });

    it("counts About Me's draft for the outline, which has no heading to hold a chip", () => {
      const onCount = jest.fn();
      mockSection = makeSection({ entries: [], draftItems: [draftOf("d-about", "about", { summary: "A new summary" })] });
      render(
        <ThemeProvider theme={createAppTheme()}>
          <ProfileSection sectionType="ABOUT_ME" schema={aboutMeSchema as SectionSchema} id="profile-about" hideHeading onCount={onCount} />
        </ThemeProvider>
      );

      expect(onCount).toHaveBeenLastCalledWith(0, 1);
      expect(screen.queryByRole("button", { name: /show the first/ })).not.toBeInTheDocument();
    });
  });

  it("shows a Skills load error once, with Retry", () => {
    mockSection = makeSection({ entries: [], activeItems: [], error: new Error("Network Error") });
    render(
      <ThemeProvider theme={createAppTheme()}>
        <ProfileSection sectionType="SKILLS" schema={skillsSchema as SectionSchema} id="profile-skills" />
      </ThemeProvider>
    );

    expect(screen.getAllByText(/Network Error/)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mockSection.refresh).toHaveBeenCalled();
  });

  it("can be focused from the outline", () => {
    render(view());

    expect(screen.getByRole("region", { name: "Work Experience" })).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("heading", { name: "Work Experience" }).closest("[data-section-heading]")).not.toBeNull();
  });

  it("lights About's name row when the outline follows it, as About shows no heading", () => {
    mockSection = makeSection({ entries: [] });
    render(
      <ThemeProvider theme={createAppTheme()}>
        <ProfileSection sectionType="ABOUT_ME" schema={aboutMeSchema as SectionSchema} id="profile-about" hideHeading />
      </ThemeProvider>
    );

    const about = screen.getByRole("region", { name: aboutMeSchema.title });
    const targets = about.querySelectorAll("[data-section-heading]");
    expect(targets).toHaveLength(1);
    expect(targets[0]).toHaveAttribute("data-entry-title");
  });
});
