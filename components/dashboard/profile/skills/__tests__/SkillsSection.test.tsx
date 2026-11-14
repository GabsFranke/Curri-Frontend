import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { SkillItem } from "@/config/schemas/skills.schema";
import type { ItemVersion, ProfileItem } from "@/types/profile-schema.types";
import { useVersionStore } from "@/store/versionStore";
import * as versionApi from "@/lib/api/version";
import { SkillsSection } from "../SkillsSection";

jest.mock("@/lib/api/version", () => ({
  bulkPromoteDrafts: jest.fn(),
  bulkDeleteDrafts: jest.fn(),
}));

const mockedApi = versionApi as jest.Mocked<typeof versionApi>;

// The section renders many MUI rows and menus; a busy machine needs more than the default 5 seconds.
jest.setTimeout(15_000);

const skill = (canonicalId: string, data: SkillItem, overrides: Partial<ItemVersion<SkillItem>> = {}): ProfileItem<SkillItem> => {
  const version: ItemVersion<SkillItem> = {
    id: `v-${canonicalId}`,
    auth0_user_id: "user-1",
    canonical_id: canonicalId,
    section_type: "SKILLS",
    version: 1,
    parent_id: null,
    status: "ACTIVE",
    created_by: "USER",
    created_at: "2026-10-20T10:00:00.000Z",
    user_approved: true,
    user_edited: true,
    data,
    ...overrides,
  };
  return { version, data: version.data };
};

const draft = (id: string, canonicalId: string, data: SkillItem) =>
  skill(canonicalId, data, { id, status: "DRAFT", created_by: "AGENT", user_approved: false, user_edited: false });

const ACTIVE = [
  skill("skill-react", { skill_name: "React", category: "Framework", proficiency: "Advanced" }),
  skill("skill-ts", { skill_name: "TypeScript", category: "Programming Language", proficiency: "Expert" }),
  skill("skill-docker", { skill_name: "Docker", category: "Tool" }),
  skill("skill-lead", { skill_name: "Leadership" }),
];

const DRAFTS = [
  draft("d-react", "skill-react", { skill_name: "React", category: "Framework", proficiency: "Expert" }),
  draft("d-go", "skill-go", { skill_name: "Go", category: "Programming Language" }),
];

const store = {
  createItem: jest.fn(),
  updateActiveItem: jest.fn(),
  deleteItem: jest.fn(),
  acceptDraft: jest.fn(),
  rejectDraft: jest.fn(),
};

const renderSkills = (activeItems = ACTIVE, draftItems: ProfileItem<SkillItem>[] = []) => {
  const onRevalidate = jest.fn().mockResolvedValue(undefined);
  render(
    <ThemeProvider theme={createAppTheme()}>
      <SkillsSection activeItems={activeItems} draftItems={draftItems} isLoading={false} onRevalidate={onRevalidate} />
    </ThemeProvider>
  );
  return { onRevalidate };
};

const editName = (from: string, to: string) => {
  fireEvent.click(screen.getByRole("button", { name: `Skill name: ${from}. Click to edit` }));
  const input = screen.getByRole("textbox", { name: "Skill name" });
  fireEvent.change(input, { target: { value: to } });
  fireEvent.keyDown(input, { key: "Enter" });
};

beforeEach(() => {
  jest.clearAllMocks();
  store.createItem.mockResolvedValue({});
  store.updateActiveItem.mockResolvedValue({});
  store.deleteItem.mockResolvedValue(undefined);
  store.acceptDraft.mockResolvedValue({});
  store.rejectDraft.mockResolvedValue(undefined);
  mockedApi.bulkPromoteDrafts.mockResolvedValue({ results: [], errors: [] });
  mockedApi.bulkDeleteDrafts.mockResolvedValue({ successCount: 2, errors: [] });
  useVersionStore.setState(store);
});

describe("SkillsSection", () => {
  it("groups skills by category with their proficiency, with no dashes and no toolbar for a short list", () => {
    renderSkills();

    const framework = screen.getByRole("list", { name: "Framework skills" });
    expect(within(framework).getByRole("button", { name: "Skill name: React. Click to edit" })).toBeInTheDocument();
    expect(within(framework).getByRole("button", { name: "Proficiency for React: Advanced" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "No category skills" })).getByText("Leadership")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Category: Framework. Click to edit" })).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    // No en dash (U+2013) or em dash (U+2014) anywhere.
    expect(document.body.textContent).not.toMatch(new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`));
  });

  it("adds several skills at once from the end of the list and skips the ones already there", async () => {
    const { onRevalidate } = renderSkills();

    fireEvent.click(screen.getByRole("button", { name: "Add skills" }));
    const input = screen.getByRole("textbox", { name: "New skills" });
    fireEvent.change(input, { target: { value: "Go, Rust, react" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByRole("status")).toHaveTextContent("1 duplicate skipped: react");
    expect(store.createItem).toHaveBeenCalledTimes(2);
    expect(store.createItem).toHaveBeenCalledWith("skills", { skill_name: "Go", category: undefined }, "USER");
    expect(store.createItem).toHaveBeenCalledWith("skills", { skill_name: "Rust", category: undefined }, "USER");
    expect(onRevalidate).toHaveBeenCalled();
  });

  it("adds a skill to the category it is typed in", async () => {
    renderSkills();

    fireEvent.click(screen.getByRole("button", { name: "Add skills to Tool" }));
    const input = screen.getByRole("textbox", { name: "New skills in Tool" });
    fireEvent.change(input, { target: { value: "Kubernetes" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(store.createItem).toHaveBeenCalledWith("skills", { skill_name: "Kubernetes", category: "Tool" }, "USER"));
  });

  it("edits a skill's name in place", async () => {
    renderSkills();

    editName("React", "React.js");

    await waitFor(() =>
      expect(store.updateActiveItem).toHaveBeenCalledWith("skills", "skill-react", {
        skill_name: "React.js",
        category: "Framework",
        proficiency: "Advanced",
      })
    );
  });

  it("saves two quick edits to one skill one after the other, so both land in order", async () => {
    let finishFirst: () => void = () => undefined;
    store.updateActiveItem.mockImplementationOnce(() => new Promise<object>((resolve) => (finishFirst = () => resolve({}))));
    renderSkills();

    editName("React", "React.js");
    fireEvent.click(screen.getByRole("button", { name: "Proficiency for React.js: Advanced" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Expert" }));

    // The second save waits for the first, so the two never race for one version number.
    await waitFor(() => expect(store.updateActiveItem).toHaveBeenCalledTimes(1));
    await act(async () => undefined);
    expect(store.updateActiveItem).toHaveBeenCalledTimes(1);

    await act(async () => finishFirst());

    await waitFor(() => expect(store.updateActiveItem).toHaveBeenCalledTimes(2));
    expect(store.updateActiveItem).toHaveBeenNthCalledWith(1, "skills", "skill-react", {
      skill_name: "React.js",
      category: "Framework",
      proficiency: "Advanced",
    });
    expect(store.updateActiveItem).toHaveBeenNthCalledWith(2, "skills", "skill-react", {
      skill_name: "React.js",
      category: "Framework",
      proficiency: "Expert",
    });
  });

  it("builds a bulk save from the name just saved, not from the props the refresh has not updated yet", async () => {
    let finishFirst: () => void = () => undefined;
    store.updateActiveItem.mockImplementationOnce(() => new Promise<object>((resolve) => (finishFirst = () => resolve({}))));
    renderSkills();

    editName("Leadership", "Leadership coaching");
    await waitFor(() => expect(store.updateActiveItem).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Leadership coaching" }));
    fireEvent.click(screen.getByRole("button", { name: "Set category" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Soft Skill" }));
    await act(async () => finishFirst());

    await waitFor(() => expect(store.updateActiveItem).toHaveBeenCalledTimes(2));
    expect(store.updateActiveItem).toHaveBeenNthCalledWith(2, "skills", "skill-lead", {
      skill_name: "Leadership coaching",
      category: "Soft Skill",
    });
  });

  it("builds a row save from the category a bulk save just queued", async () => {
    let finishFirst: () => void = () => undefined;
    store.updateActiveItem.mockImplementationOnce(() => new Promise<object>((resolve) => (finishFirst = () => resolve({}))));
    renderSkills();

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Leadership" }));
    fireEvent.click(screen.getByRole("button", { name: "Set category" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Soft Skill" }));
    await waitFor(() => expect(store.updateActiveItem).toHaveBeenCalledTimes(1));
    editName("Leadership", "Leadership coaching");
    await act(async () => finishFirst());

    await waitFor(() => expect(store.updateActiveItem).toHaveBeenCalledTimes(2));
    expect(store.updateActiveItem).toHaveBeenNthCalledWith(2, "skills", "skill-lead", {
      skill_name: "Leadership coaching",
      category: "Soft Skill",
    });
  });

  it("does not save an empty name and says why", async () => {
    renderSkills();

    editName("React", "   ");

    expect(await screen.findByRole("alert")).toHaveTextContent("Skill name is required");
    expect(store.updateActiveItem).not.toHaveBeenCalled();
  });

  it("changes a skill's proficiency inline and moves it to another category from its menu", async () => {
    renderSkills();

    fireEvent.click(screen.getByRole("button", { name: "Proficiency for React: Advanced" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Expert" }));
    await waitFor(() =>
      expect(store.updateActiveItem).toHaveBeenCalledWith("skills", "skill-react", expect.objectContaining({ proficiency: "Expert" }))
    );

    fireEvent.click(screen.getByRole("button", { name: "More for Docker" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Framework" }));
    await waitFor(() =>
      expect(store.updateActiveItem).toHaveBeenCalledWith("skills", "skill-docker", { skill_name: "Docker", category: "Framework" })
    );
  });

  it("deletes a skill only after the confirm in its menu", async () => {
    const { onRevalidate } = renderSkills();

    fireEvent.click(screen.getByRole("button", { name: "More for React" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(screen.getByText("Delete React?")).toBeInTheDocument();
    expect(store.deleteItem).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    await waitFor(() => expect(store.deleteItem).toHaveBeenCalledWith("skill-react"));
    await waitFor(() => expect(onRevalidate).toHaveBeenCalled());
  });

  it("bulk deletes the selected skills after the confirm under the selection bar, with no dialog", async () => {
    renderSkills();

    fireEvent.click(screen.getByRole("checkbox", { name: "Select React" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Docker" }));
    const bar = screen.getByRole("toolbar", { name: "Selected skills" });
    expect(bar).toHaveTextContent("2 selected");

    fireEvent.click(within(bar).getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("group", { name: "Delete 2 skills?" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(store.deleteItem).not.toHaveBeenCalled();

    fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(store.deleteItem).toHaveBeenCalledTimes(2));
    expect(store.deleteItem).toHaveBeenCalledWith("skill-react");
    expect(store.deleteItem).toHaveBeenCalledWith("skill-docker");
    await waitFor(() => expect(screen.queryByRole("toolbar", { name: "Selected skills" })).not.toBeInTheDocument());
  });

  it("sets the category of the selected skills", async () => {
    renderSkills();

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Leadership" }));
    fireEvent.click(screen.getByRole("button", { name: "Set category" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Soft Skill" }));

    await waitFor(() =>
      expect(store.updateActiveItem).toHaveBeenCalledWith("skills", "skill-lead", { skill_name: "Leadership", category: "Soft Skill" })
    );
  });

  it("shows Curri's drafts as tracked changes, accepted and undone one at a time", async () => {
    const { onRevalidate } = renderSkills(ACTIVE, DRAFTS);

    // The skill Curri changes waits, read only, until the change is accepted or undone.
    expect(screen.getByRole("button", { name: "Proficiency for React: Advanced" })).toBeDisabled();
    expect(screen.getByText("React · Advanced · Framework").closest("del")).not.toBeNull();
    expect(screen.getByText("React · Expert · Framework").closest("ins")).not.toBeNull();
    expect(screen.getByText("Go · Programming Language").closest("ins")).not.toBeNull();

    // Each suggestion's Accept and Undo sit beside its reason.
    const actionsOf = (reason: string) => within(screen.getByText(reason).parentElement as HTMLElement);
    fireEvent.click(actionsOf("Suggested by Curri · Proficiency").getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(store.acceptDraft).toHaveBeenCalledWith("d-react"));
    await waitFor(() => expect(onRevalidate).toHaveBeenCalledTimes(1));

    fireEvent.click(actionsOf("Suggested by Curri").getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(store.rejectDraft).toHaveBeenCalledWith("d-go"));
  });

  it("marks each suggestion as a focusable target for the section's suggestions chip, in the order shown", () => {
    renderSkills(ACTIVE, DRAFTS);

    const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-suggested]"));
    expect(targets.map((target) => target.getAttribute("aria-label"))).toEqual(["Suggestion for React", "Suggestion for Go"]);
    targets[0].focus();
    expect(targets[0]).toHaveFocus();
  });

  it("accepts all suggestions once even when clicked twice, and reports a partial failure", async () => {
    let finish: (value: Awaited<ReturnType<typeof versionApi.bulkPromoteDrafts>>) => void = () => undefined;
    mockedApi.bulkPromoteDrafts.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderSkills(ACTIVE, DRAFTS);

    expect(screen.getByText("Suggested by Curri: 1 new, 1 change")).toBeInTheDocument();
    const acceptAll = screen.getByRole("button", { name: "Accept all" });
    fireEvent.click(acceptAll);
    fireEvent.click(acceptAll);
    expect(acceptAll).toBeDisabled();
    expect(mockedApi.bulkPromoteDrafts).toHaveBeenCalledTimes(1);
    expect(mockedApi.bulkPromoteDrafts).toHaveBeenCalledWith(["d-react", "d-go"]);

    await act(async () => finish({ results: [DRAFTS[0]], errors: [{ versionId: "d-go", error: "Conflict" }] }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Partially completed: 1 succeeded, 1 failed");
    expect(acceptAll).toBeEnabled();
  });

  it("undoes all suggestions only after the inline confirm", async () => {
    renderSkills(ACTIVE, DRAFTS);

    fireEvent.click(screen.getByRole("button", { name: "Undo all" }));
    const confirm = screen.getByRole("group", { name: "Undo all 2 suggestions?" });
    expect(mockedApi.bulkDeleteDrafts).not.toHaveBeenCalled();

    fireEvent.click(within(confirm).getByRole("button", { name: "Undo all" }));

    await waitFor(() => expect(mockedApi.bulkDeleteDrafts).toHaveBeenCalledWith(["d-react", "d-go"]));
    expect(screen.queryByRole("group", { name: "Undo all 2 suggestions?" })).not.toBeInTheDocument();
  });

  it("renames a category for all its skills while a search shows only some of them", async () => {
    const many = [
      ...ACTIVE,
      skill("skill-js", { skill_name: "JavaScript", category: "Programming Language", proficiency: "Advanced" }),
      skill("skill-py", { skill_name: "Python", category: "Programming Language", proficiency: "Beginner" }),
      skill("skill-git", { skill_name: "Git", category: "Tool", proficiency: "Expert" }),
      skill("skill-figma", { skill_name: "Figma", category: "Software" }),
      skill("skill-vue", { skill_name: "Vue", category: "Framework", proficiency: "Intermediate" }),
      skill("skill-sql", { skill_name: "SQL", category: "Technical Skill" }),
    ];
    renderSkills(many);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search skills" }), { target: { value: "script" } });
    fireEvent.click(screen.getByRole("button", { name: "Category: Programming Language. Click to edit" }));
    const input = screen.getByRole("textbox", { name: "Category" });
    fireEvent.change(input, { target: { value: "Languages" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(store.updateActiveItem).toHaveBeenCalledTimes(3));
    const saved = store.updateActiveItem.mock.calls.map(([, id, data]) => [id, data.category]).sort();
    expect(saved).toEqual([
      ["skill-js", "Languages"],
      ["skill-py", "Languages"],
      ["skill-ts", "Languages"],
    ]);
  });

  it("filters a long list by search, proficiency and category", () => {
    const many = [
      ...ACTIVE,
      skill("skill-js", { skill_name: "JavaScript", category: "Programming Language", proficiency: "Advanced" }),
      skill("skill-py", { skill_name: "Python", category: "Programming Language", proficiency: "Beginner" }),
      skill("skill-git", { skill_name: "Git", category: "Tool", proficiency: "Expert" }),
      skill("skill-figma", { skill_name: "Figma", category: "Software" }),
      skill("skill-vue", { skill_name: "Vue", category: "Framework", proficiency: "Intermediate" }),
      skill("skill-sql", { skill_name: "SQL", category: "Technical Skill" }),
    ];
    renderSkills(many);
    const shown = () => screen.queryAllByRole("button", { name: /^Skill name: / }).map((button) => button.textContent);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search skills" }), { target: { value: "script" } });
    expect(shown()).toEqual(["TypeScript", "JavaScript"]);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search skills" }), { target: { value: "" } });
    fireEvent.click(within(screen.getByRole("group", { name: "Proficiency" })).getByRole("button", { name: "Expert" }));
    expect(shown()).toEqual(["TypeScript", "Git"]);

    fireEvent.click(within(screen.getByRole("group", { name: "Proficiency" })).getByRole("button", { name: "All levels" }));
    fireEvent.click(screen.getByRole("button", { name: "Category: All categories" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Tool" }));
    expect(shown()).toEqual(["Docker", "Git"]);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search skills" }), { target: { value: "nothing like it" } });
    expect(screen.getByText("No skills match these filters.")).toBeInTheDocument();
  });
});
