import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { aboutMeSchema, experienceSchema, skillsSummarySchema } from "@/config/schemas";
import type { ItemVersion, ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import { MAX_CONTEXT_ITEMS, templateChatItem, useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import ProfileEntry from "../ProfileEntry";
import type { ProfileChange, ProfileData, ProfileEntryState } from "../useProfileSection";

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));

const LABEL = "Frontend Developer, Bloom Health";
/** A control's name inside the entry: every name carries the entry's. */
const n = (text: string) => `${text} in ${LABEL}`;
const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const DATA: ProfileData = {
  job_title: "Frontend Developer",
  company_name: "Bloom Health",
  start_date: "2023-08-01",
  end_date: null,
  location: "Remote",
  description: "",
  highlights: ["Built the patient portal", "Cut load times by 30 percent", "Led the accessibility work"],
  metadata: {
    team_size: 3,
    evidence: [
      { highlight: 0, skills: ["React"] },
      { highlight: 1, skills: ["Performance"], metric: "30% faster loads" },
      { highlight: 2, skills: ["WCAG"] },
    ],
  },
  display_order: 0,
};

const version = (overrides: Partial<ItemVersion<ProfileData>>): ItemVersion<ProfileData> => ({
  id: "v2",
  auth0_user_id: "user-1",
  canonical_id: "experience-1",
  section_type: "EXPERIENCE",
  version: 2,
  parent_id: null,
  status: "ACTIVE",
  created_by: "USER",
  created_at: "2026-10-20T10:00:00.000Z",
  user_approved: true,
  user_edited: true,
  data: DATA,
  ...overrides,
});

const item = (overrides: Partial<ItemVersion<ProfileData>> = {}): ProfileItem<ProfileData> => {
  const v = version(overrides);
  return { version: v, data: v.data };
};

const entryWith = (overrides: Partial<ProfileEntryState> = {}, data: ProfileData = DATA): ProfileEntryState => ({
  canonicalId: "experience-1",
  active: item({ data }),
  drafts: [],
  versions: [
    version({ id: "v1", version: 1, status: "SUPERSEDED", created_by: "IMPORT", data: { ...data, location: "Berlin" } }),
    version({ data }),
  ],
  ...overrides,
});

const makeSection = () => ({
  save: jest.fn().mockResolvedValue("experience-1"),
  remove: jest.fn().mockResolvedValue(undefined),
  accept: jest.fn().mockResolvedValue(undefined),
  undo: jest.fn().mockResolvedValue(undefined),
  reviseDraft: jest.fn().mockResolvedValue(undefined),
  restore: jest.fn().mockResolvedValue(undefined),
});
type Section = ReturnType<typeof makeSection>;

const wrap = (ui: React.ReactElement) => <ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>;

const renderEntry = (entry: ProfileEntryState | null, section: Section = makeSection(), schema: SectionSchema = experienceSchema as SectionSchema) => {
  const view = render(wrap(<ProfileEntry schema={schema} sectionType="EXPERIENCE" entry={entry} section={section} />));
  return { section, ...view };
};

/** The data the last save would write over `base`: the change it sent, applied to it. */
const savedData = (section: Section, base: ProfileData = DATA) => (section.save.mock.calls.at(-1)?.[1] as ProfileChange)(base);

const openMenu = () => fireEvent.click(screen.getByRole("button", { name: `More for ${LABEL}` }));

const startEdit = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${esc(name)}: `) }));
  return screen.getByRole("textbox", { name });
};

const type = (name: string, text: string, key = "Enter") => {
  const input = startEdit(name);
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key });
  return input;
};

/** Deletes a highlight through its menu and the inline confirm. */
const deleteHighlight = (label: string) => {
  fireEvent.click(screen.getByRole("button", { name: `More for ${label}` }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
  expect(screen.getByText("Delete this highlight?")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
};

beforeEach(() => {
  mockShowSnackbar.mockClear();
  useChatContextStore.getState().reset();
  useChatSessionStore.setState({ focusedSessionId: "session-1" });
});

describe("ProfileEntry", () => {
  it("edits the title in place and saves the change to the entry's latest data", async () => {
    const { section } = renderEntry(entryWith());

    type(n("Job Title"), "Senior Frontend Developer");

    await waitFor(() => expect(section.save).toHaveBeenCalledTimes(1));
    expect(section.save.mock.calls[0][0]).toEqual(entryWith());
    expect(savedData(section)).toEqual({ ...DATA, job_title: "Senior Frontend Developer" });
    // The change applies to whatever the entry holds by then, so an edit saved meanwhile elsewhere is kept.
    expect(savedData(section, { ...DATA, location: "Lisbon" })).toMatchObject({ job_title: "Senior Frontend Developer", location: "Lisbon" });
  });

  it("saves when focus leaves the field", async () => {
    const { section } = renderEntry(entryWith());

    const input = startEdit(n("Location"));
    fireEvent.change(input, { target: { value: "Berlin" } });
    fireEvent.blur(input);

    await waitFor(() => expect(section.save).toHaveBeenCalledTimes(1));
    expect(savedData(section).location).toBe("Berlin");
  });

  it("does not save a cleared required field, says why and keeps the field open with the text", async () => {
    const { section } = renderEntry(entryWith());

    type(n("Job Title"), "");

    expect(section.save).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Job title is required");
    expect(await screen.findByRole("textbox", { name: n("Job Title") })).toHaveValue("");
  });

  it("keeps a rejected text in its own field and leaves every other open field as it is", async () => {
    let reject: (error: Error) => void = () => {};
    const section = makeSection();
    section.save.mockImplementationOnce(() => new Promise((_, fail) => (reject = fail)));
    renderEntry(entryWith(), section);

    type(n("Highlight 1"), "Built the patient portal for 40 clinics");
    const location = startEdit(n("Location"));
    fireEvent.change(location, { target: { value: "Berlin typing" } });
    await act(async () => reject(new Error("Invalid metadata. metadata.evidence.0.metric: too long")));

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid metadata");
    expect(screen.getByRole("textbox", { name: n("Location") })).toHaveValue("Berlin typing");
    expect(screen.getByRole("textbox", { name: n("Highlight 1") })).toHaveValue("Built the patient portal for 40 clinics");
  });

  it("renumbers the evidence when a highlight is deleted, and moves focus to the next highlight", async () => {
    const section = makeSection();
    const { rerender } = renderEntry(entryWith(), section);

    deleteHighlight(n("Highlight 1"));

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    const next = savedData(section);
    expect(next).toEqual({
      ...DATA,
      highlights: ["Cut load times by 30 percent", "Led the accessibility work"],
      metadata: {
        team_size: 3,
        evidence: [
          { highlight: 0, skills: ["Performance"], metric: "30% faster loads" },
          { highlight: 1, skills: ["WCAG"] },
        ],
      },
    });
    rerender(wrap(<ProfileEntry schema={experienceSchema as SectionSchema} sectionType="EXPERIENCE" entry={entryWith({}, next)} section={section} />));
    await waitFor(() => expect(screen.getByRole("button", { name: new RegExp(`^${esc(n("Highlight 1"))}: Cut load`) })).toHaveFocus());
  });

  it("keeps each highlight's evidence with it when a highlight moves", async () => {
    const { section } = renderEntry(entryWith());

    fireEvent.click(screen.getByRole("button", { name: `More for ${n("Highlight 3")}` }));
    expect(screen.getByRole("menuitem", { name: "Move down" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("menuitem", { name: "Move up" }));

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    const data = savedData(section);
    expect(data.highlights).toEqual(["Built the patient portal", "Led the accessibility work", "Cut load times by 30 percent"]);
    expect((data.metadata as { evidence: unknown }).evidence).toEqual([
      { highlight: 0, skills: ["React"] },
      { highlight: 1, skills: ["WCAG"] },
      { highlight: 2, skills: ["Performance"], metric: "30% faster loads" },
    ]);
  });

  it("drops a metric cleared in place instead of saving it empty", async () => {
    const { section } = renderEntry(entryWith());

    type(`Metric for ${n("Highlight 2")}`, "  ");

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    const evidence = (savedData(section).metadata as { evidence: Array<Record<string, unknown>> }).evidence;
    expect(evidence.find((entry) => entry.highlight === 1)).toEqual({ highlight: 1, skills: ["Performance"] });
  });

  it("adds a skill chip under a highlight and gives focus back to the add button", async () => {
    const { section } = renderEntry(entryWith());

    fireEvent.click(screen.getByRole("button", { name: `Add a skill to ${n("Highlight 1")}` }));
    const input = screen.getByRole("textbox", { name: `New skill for ${n("Highlight 1")}` });
    fireEvent.change(input, { target: { value: "TypeScript" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    const evidence = (savedData(section).metadata as { evidence: Array<Record<string, unknown>> }).evidence;
    expect(evidence[0]).toEqual({ highlight: 0, skills: ["React", "TypeScript"] });
    await waitFor(() => expect(screen.getByRole("button", { name: `Add a skill to ${n("Highlight 1")}` })).toHaveFocus());
  });

  it("checks only the highlight that changed, so a short one saved earlier blocks nothing", async () => {
    const data = { ...DATA, highlights: ["Led team", "Shipped the billing rewrite"], metadata: {} };
    const { section } = renderEntry(entryWith({}, data));

    fireEvent.click(screen.getByRole("button", { name: `Add a skill to ${n("Highlight 2")}` }));
    const input = screen.getByRole("textbox", { name: `New skill for ${n("Highlight 2")}` });
    fireEvent.change(input, { target: { value: "Stripe" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(section.save).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect((savedData(section, data).metadata as { evidence: unknown }).evidence).toEqual([{ highlight: 1, skills: ["Stripe"] }]);

    // A new highlight that is too short is still refused.
    type(n("Highlight 2"), "Short");
    expect(section.save).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toHaveTextContent("Each highlight must be between 10 and 500 characters");
  });

  it("stops offering a skill at the backend's 20", () => {
    const skills = Array.from({ length: 20 }, (_, index) => `Skill ${index + 1}`);
    const data = { ...DATA, metadata: { evidence: [{ highlight: 0, skills }] } };
    renderEntry(entryWith({}, data));

    expect(screen.queryByRole("button", { name: `Add a skill to ${n("Highlight 1")}` })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Add a skill to ${n("Highlight 2")}` })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${esc(`Skill 1 for ${n("Highlight 1")}`)}: `) }));
    expect(screen.getByRole("textbox", { name: `Skill 1 for ${n("Highlight 1")}` })).toHaveAttribute("maxLength", "80");
  });

  it("turns legacy list-form metadata into an object on a highlight edit instead of replacing it", async () => {
    const data = { job_title: "Dev", company_name: "Acme", highlights: ["Alpha highlight text"], metadata: [{ key: "team_size", value: 4 }] };
    const entry = entryWith({}, data);
    const section = makeSection();
    render(wrap(<ProfileEntry schema={experienceSchema as SectionSchema} sectionType="EXPERIENCE" entry={entry} section={section} />));

    type("Highlight 1 in Dev, Acme", "Alpha highlight text two");

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    expect(savedData(section, data).metadata).toEqual({ team_size: 4 });
  });

  it("leaves metadata of an unknown shape as it is", async () => {
    const data = { job_title: "Dev", company_name: "Acme", highlights: ["Alpha highlight text"], metadata: "free text" };
    const section = makeSection();
    render(wrap(<ProfileEntry schema={experienceSchema as SectionSchema} sectionType="EXPERIENCE" entry={entryWith({}, data)} section={section} />));

    fireEvent.click(screen.getByRole("button", { name: "Add a skill to Highlight 1 in Dev, Acme" }));
    const input = screen.getByRole("textbox", { name: "New skill for Highlight 1 in Dev, Acme" });
    fireEvent.change(input, { target: { value: "Go" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    expect(savedData(section, data).metadata).toBe("free text");
  });

  it("keeps Skills Summary's stored evidence through a highlight edit and shows no chips there", async () => {
    const data = {
      description: "x",
      highlights: ["Alpha highlight text", "Bravo highlight text"],
      metadata: { evidence: [{ highlight: 0, skills: ["Go"] }], technologies: ["Go"] },
    };
    const section = makeSection();
    render(wrap(<ProfileEntry schema={skillsSummarySchema as SectionSchema} sectionType="SKILLS_SUMMARY" entry={entryWith({}, data)} section={section} />));

    expect(screen.queryByRole("button", { name: /^Add a skill/ })).not.toBeInTheDocument();
    type("Highlight 2 in Skills Summary", "Bravo highlight text two");

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    expect(savedData(section, data).metadata).toEqual({ evidence: [{ highlight: 0, skills: ["Go"] }], technologies: ["Go"] });
  });

  it("saves links whose label or URL is not text without throwing", async () => {
    const data = { name: "Maya", lastName: "Patel", links: [{ key: 7, value: "https://maya.dev" }, { key: "GitHub", value: "https://github.com/maya" }] };
    const section = makeSection();
    render(wrap(<ProfileEntry schema={aboutMeSchema as SectionSchema} sectionType="ABOUT_ME" entry={entryWith({}, data)} section={section} />));

    fireEvent.click(screen.getByRole("button", { name: "Remove GitHub in Maya Patel" }));

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    expect(savedData(section, data).links).toEqual([{ key: "7", value: "https://maya.dev" }]);
  });

  it("shows the facts as one table, a list as chips and a single value as one chip", async () => {
    const data = { ...DATA, metadata: { ...(DATA.metadata as object), technologies: ["React", "Node"] } };
    const { section } = renderEntry(entryWith({}, data));

    expect(screen.getByRole("heading", { name: "Facts" })).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Facts" });
    // The evidence is not a fact: it stays under the highlights.
    expect(within(table).getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual(["Team size", "Technologies"]);
    expect(within(screen.getByRole("list", { name: n("Technologies") })).getByText("Node")).toBeInTheDocument();

    // A number stays a number.
    type(`Value 1 for ${n("Team size")}`, "5");
    await waitFor(() => expect(section.save).toHaveBeenCalledTimes(1));
    expect((savedData(section, data).metadata as Record<string, unknown>).team_size).toBe(5);

    fireEvent.click(screen.getByRole("button", { name: `Remove Technologies from ${LABEL}` }));
    await waitFor(() => expect(section.save).toHaveBeenCalledTimes(2));
    const metadata = savedData(section, data).metadata as Record<string, unknown>;
    expect(metadata).not.toHaveProperty("technologies");
    expect(metadata.evidence).toEqual((DATA.metadata as Record<string, unknown>).evidence);
  });

  it("adds a row with a label and a first value", async () => {
    const { section } = renderEntry(entryWith());

    fireEvent.click(screen.getByRole("button", { name: n("Add a row to the facts") }));
    const key = screen.getByRole("textbox", { name: n("New row label") });
    fireEvent.change(key, { target: { value: "Languages" } });
    fireEvent.keyDown(key, { key: "Enter" });
    const value = screen.getByRole("textbox", { name: n("First value of Languages") });
    fireEvent.change(value, { target: { value: "English" } });
    fireEvent.keyDown(value, { key: "Enter" });

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    expect(savedData(section).metadata).toMatchObject({ team_size: 3, Languages: "English" });
  });

  it("says why a row label was not saved and keeps the field open", async () => {
    const data = { ...DATA, metadata: { team_size: 3, tools: ["Jira"] } };
    const { section } = renderEntry(entryWith({}, data));

    type(n("Tools label"), "Team Size");

    expect(screen.getByRole("alert")).toHaveTextContent("There is already a row called Team size.");
    expect(await screen.findByRole("textbox", { name: n("Tools label") })).toHaveValue("Team Size");
    expect(section.save).not.toHaveBeenCalled();
  });

  it("shows a highlight's evidence adds only on hover or focus, and nothing under an untouched highlight", () => {
    const data = { ...DATA, metadata: { evidence: [{ highlight: 1, skills: ["Performance"], metric: "30% faster loads" }] } };
    renderEntry(entryWith({}, data));

    const untouched = screen.getByRole("list", { name: `Evidence for ${n("Highlight 1")}` });
    const proven = screen.getByRole("list", { name: `Evidence for ${n("Highlight 2")}` });
    // Still in the page for Tab and screen readers; the highlight shows them while pointed at or focused.
    const addMetric = screen.getByRole("button", { name: `Add a metric to ${n("Highlight 1")}` });
    const addSkill = screen.getByRole("button", { name: `Add a skill to ${n("Highlight 1")}` });
    expect(addMetric.closest("li")).toHaveClass("evidence-add");
    expect(addSkill.closest("li")).toHaveClass("evidence-add");
    expect(within(proven).getByRole("button", { name: `Add a skill to ${n("Highlight 2")}` }).closest("li")).toHaveClass("evidence-add");
    // An untouched highlight's row folds away; one with evidence keeps its chips.
    expect(within(untouched).queryByRole("button", { name: /^Remove / })).toBeNull();
    expect(within(proven).getByText("30% faster loads")).toBeInTheDocument();
    const rules = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .map((rule) => rule.cssText.replace(/\s+/g, " "))
      .join(" ");
    // Hidden only where a pointer can hover (touch screens always show them), and only by opacity: their space is
    // kept, so pointing at a highlight does not make it grow.
    expect(rules).toMatch(/@media \(hover: ?hover\) ?\{ ?[^}]*:not\(:hover\):not\(:focus-within\) \.evidence-add ?\{ ?opacity: ?0; ?\}/);
    expect(rules).not.toMatch(/\.evidence-add ?\{[^}]*(position: ?absolute|display: ?none)/);
    expect(rules).not.toMatch(/grid-template-rows: ?0fr/);
  });

  it("offers About's quick-add rows while they are missing and saves one as a plain key", async () => {
    const data = { name: "Maya", lastName: "Patel", metadata: { languages: ["English", "Spanish"] } };
    const section = makeSection();
    render(wrap(<ProfileEntry schema={aboutMeSchema as SectionSchema} sectionType="ABOUT_ME" entry={entryWith({}, data)} section={section} />));

    const table = screen.getByRole("table", { name: "Facts" });
    expect(within(table).getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual([
      "Languages",
      "Work authorization",
      "Open to relocation",
      "Notice period",
      "Salary expectation",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Add to Notice period in Maya Patel" }));
    const input = screen.getByRole("textbox", { name: "New value for Notice period in Maya Patel" });
    fireEvent.change(input, { target: { value: "30 days" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    expect(savedData(section, data).metadata).toEqual({ languages: ["English", "Spanish"], "Notice period": "30 days" });
  });

  it("shows a rejected save's message at the entry", async () => {
    const section = makeSection();
    section.save.mockRejectedValue(new Error("Invalid metadata. metadata.evidence.0.metric: String must contain at least 1 character(s)"));
    renderEntry(entryWith(), section);

    deleteHighlight(n("Highlight 1"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid metadata. metadata.evidence.0.metric");
  });

  describe("a pending version", () => {
    const draftOf = (data: ProfileData) => item({ id: "v3", version: 3, status: "DRAFT", created_by: "AGENT", data });

    it("shows Curri's version as a tracked change and wires Accept and Undo", () => {
      const draft = draftOf({ ...DATA, highlights: ["Built the patient portal used by 40 clinics", ...(DATA.highlights as string[]).slice(1)] });
      const entry = entryWith({ drafts: [draft] });
      const { section } = renderEntry(entry);

      expect(screen.getByText("Suggested by Curri · Key Achievements")).toBeInTheDocument();
      expect(document.querySelector("del")).toHaveTextContent("Built the patient portal");
      expect(document.querySelector("ins")).toHaveTextContent("Built the patient portal used by 40 clinics");
      // The entry's own text waits until the suggestion is settled.
      expect(screen.getByRole("button", { name: new RegExp(`^${esc(n("Job Title"))}: Frontend Developer`) })).toHaveAttribute("aria-disabled", "true");

      fireEvent.click(screen.getByRole("button", { name: "Accept" }));
      expect(section.accept).toHaveBeenCalledWith(entry, draft);
    });

    it("Undo drops Curri's version", async () => {
      const draft = draftOf({ ...DATA, location: "Berlin" });
      const entry = entryWith({ drafts: [draft] });
      const { section } = renderEntry(entry);

      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await waitFor(() => expect(section.undo).toHaveBeenCalledWith(entry, draft));
    });

    it("offers Accept and Undo for each change: Undo takes one out, Accept settles once the rest is accepted", async () => {
      const draft = draftOf({ ...DATA, location: "Berlin", description: "Owned the web app" });
      const entry = entryWith({ drafts: [draft] });
      const { section } = renderEntry(entry);

      expect(screen.getByText("Suggested by Curri · Location")).toBeInTheDocument();
      expect(screen.getByText("Suggested by Curri · Description")).toBeInTheDocument();
      const [acceptLocation] = screen.getAllByRole("button", { name: "Accept" });
      fireEvent.click(acceptLocation);
      expect(section.accept).not.toHaveBeenCalled();
      expect(screen.getByText(/Location · Accepted/)).toBeInTheDocument();

      // Undo the other change: what is left (the accepted Location) is accepted.
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await waitFor(() => expect(section.reviseDraft).toHaveBeenCalledTimes(1));
      const [revisedEntry, revisedDraft, data, accept] = section.reviseDraft.mock.calls[0];
      expect(revisedEntry).toBe(entry);
      expect(revisedDraft).toBe(draft);
      expect(data).toEqual({ ...DATA, location: "Berlin" });
      expect(accept).toBe(true);
    });

    it("ignores Accept of a part while another part's Undo is still saving", async () => {
      const draft = draftOf({ ...DATA, location: "Berlin", description: "Owned the web app" });
      const entry = entryWith({ drafts: [draft] });
      const { section } = renderEntry(entry);
      let finish: () => void = () => {};
      section.reviseDraft.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));

      fireEvent.click(screen.getAllByRole("button", { name: "Undo" })[0]);
      await waitFor(() => expect(section.reviseDraft).toHaveBeenCalledTimes(1));
      fireEvent.click(screen.getAllByRole("button", { name: "Accept" })[1]);
      expect(screen.queryByText(/Accepted, saved once/)).not.toBeInTheDocument();

      await act(async () => finish());
      fireEvent.click(screen.getAllByRole("button", { name: "Accept" })[1]);
      expect(screen.getByText(/Accepted, saved once/)).toBeInTheDocument();
    });

    it("undoing one change of several keeps the others pending", async () => {
      const draft = draftOf({ ...DATA, location: "Berlin", description: "Owned the web app" });
      const entry = entryWith({ drafts: [draft] });
      const { section } = renderEntry(entry);

      fireEvent.click(screen.getAllByRole("button", { name: "Undo" })[1]);

      await waitFor(() => expect(section.reviseDraft).toHaveBeenCalledWith(entry, draft, { ...DATA, location: "Berlin" }, false));
    });

    it("shows a version that changes only facts as label and value lines", () => {
      const draft = draftOf({ ...DATA, metadata: { ...(DATA.metadata as object), technologies: ["React", "GraphQL"] } });
      renderEntry(entryWith({ drafts: [draft] }));

      expect(screen.getByText("Suggested by Curri · Facts")).toBeInTheDocument();
      expect(document.querySelector("ins")).toHaveTextContent("Technologies: React, GraphQL");
    });

    it("shows a changed field's tracked change in the field's own place: old text once struck, new text once inserted", () => {
      const schema = aboutMeSchema as SectionSchema;
      const data = { name: "Maya", lastName: "Patel", description: "I build web apps." };
      const draft = draftOf({ ...data, description: "I build accessible web apps for clinics." });
      const section = makeSection();
      const entry = entryWith({ drafts: [draft] }, data);
      render(wrap(<ProfileEntry schema={schema} sectionType="ABOUT_ME" entry={entry} section={section} />));

      expect(screen.getAllByText(/I build web apps\./)).toHaveLength(1);
      expect(screen.getAllByText(/I build accessible web apps for clinics\./)).toHaveLength(1);
      const del = document.querySelector("del");
      const ins = document.querySelector("ins");
      expect(del).toHaveTextContent("I build web apps.");
      expect(ins).toHaveTextContent("I build accessible web apps for clinics.");

      // Accept and Undo sit with it, and the parts that did not change render normally around it.
      const change = del!.closest("div")!.parentElement!;
      expect(within(change).getByText("Suggested by Curri · Professional Summary")).toBeInTheDocument();
      expect(within(change).getByRole("button", { name: "Accept" })).toBeInTheDocument();
      expect(within(change).getByRole("button", { name: "Undo" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^First Name in Maya Patel: Maya/ })).toBeInTheDocument();
      // The field is not an editor while its change waits.
      expect(screen.queryByRole("button", { name: /^Professional Summary in Maya Patel: / })).not.toBeInTheDocument();

      fireEvent.click(within(change).getByRole("button", { name: "Accept" }));
      expect(section.accept).toHaveBeenCalledWith(entry, draft);
    });

    it("puts each change at its own field, between the parts that did not change", () => {
      const draft = draftOf({ ...DATA, location: "Berlin", description: "Owned the web app" });
      renderEntry(entryWith({ drafts: [draft] }));

      const article = screen.getByRole("article", { name: LABEL });
      const [location, description] = Array.from(article.querySelectorAll("del")).map((element) => element.closest("div")!.parentElement!);
      expect(location).toHaveTextContent("Suggested by Curri · Location");
      expect(description).toHaveTextContent("Suggested by Curri · Description");
      // The location sits in the line under the title, the description among the paragraphs, above the highlights.
      expect(location.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(description.compareDocumentPosition(screen.getByText("Built the patient portal")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // Nothing is shown twice: the old location is the struck one only.
      expect(screen.getAllByText("Remote")).toHaveLength(1);
    });

    it("shows a changed value in the meta line on one line: old struck, new marked, small Accept and Undo after it", () => {
      const schema = aboutMeSchema as SectionSchema;
      const data = { name: "Maya", lastName: "Patel", location: "Brooklyn, NY" };
      const draft = draftOf({ ...data, location: "New York, NY" });
      const section = makeSection();
      const entry = entryWith({ drafts: [draft] }, data);
      render(wrap(<ProfileEntry schema={schema} sectionType="ABOUT_ME" entry={entry} section={section} />));

      const del = document.querySelector("del")!;
      const line = del.parentElement!;
      expect(del).toHaveTextContent("Brooklyn, NY");
      expect(line.querySelector("ins")).toHaveTextContent("New York, NY");
      expect(within(line).getByRole("button", { name: "Accept" })).toHaveAccessibleDescription("Suggested by Curri · Location");
      expect(line.querySelector("div")).toBeNull();

      fireEvent.click(within(line).getByRole("button", { name: "Accept" }));
      expect(section.accept).toHaveBeenCalledWith(entry, draft);
    });

    it("keeps an accepted meta value's note and Undo on one line too", () => {
      const schema = aboutMeSchema as SectionSchema;
      const data = { name: "Maya", lastName: "Patel", location: "Brooklyn, NY", email: "maya@example.com" };
      const draft = draftOf({ ...data, location: "New York, NY", email: "m@example.com" });
      render(wrap(<ProfileEntry schema={schema} sectionType="ABOUT_ME" entry={entryWith({ drafts: [draft] }, data)} section={makeSection()} />));

      fireEvent.click(screen.getAllByRole("button", { name: "Accept" })[0]);

      const note = screen.getByText(/Accepted, saved once the other changes are settled/);
      expect(note.parentElement!.tagName).toBe("SPAN");
      expect(within(note.parentElement!).getByRole("button", { name: /^Undo/ })).toBeInTheDocument();
    });

    it("shows a changed fact where the facts are, in place of its row", () => {
      const draft = draftOf({ ...DATA, metadata: { ...(DATA.metadata as object), team_size: 5 } });
      renderEntry(entryWith({ drafts: [draft] }));

      expect(screen.getByText("Suggested by Curri · Facts")).toBeInTheDocument();
      expect(document.querySelector("del")).toHaveTextContent("Team size: 3");
      expect(document.querySelector("ins")).toHaveTextContent("Team size: 5");
      expect(screen.getAllByText(/Team size/)).toHaveLength(2);
    });

    it("closes a field open when Curri's version arrives, keeps the typed text shown and saves nothing", async () => {
      const section = makeSection();
      const schema = experienceSchema as SectionSchema;
      const { rerender } = renderEntry(entryWith(), section);

      const input = startEdit(n("Job Title"));
      fireEvent.change(input, { target: { value: "Lead Dev" } });
      rerender(wrap(<ProfileEntry schema={schema} sectionType="EXPERIENCE" entry={entryWith({ drafts: [draftOf({ ...DATA, location: "Berlin" })] })} section={section} />));

      await waitFor(() => expect(screen.queryByRole("textbox", { name: n("Job Title") })).not.toBeInTheDocument());
      expect(screen.getByText("Not saved: Lead Dev")).toBeInTheDocument();
      expect(section.save).not.toHaveBeenCalled();
    });
  });

  describe("history", () => {
    it("opens inline, focused, with each version's changes, and restores one by its number", async () => {
      const entry = entryWith();
      const { section } = renderEntry(entry);

      openMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "History" }));

      const history = screen.getByRole("region", { name: `History of ${LABEL}` });
      await waitFor(() => expect(history).toHaveFocus());
      expect(within(history).getByText("Current")).toBeInTheDocument();
      expect(within(history).getByText(/Imported/)).toBeInTheDocument();

      fireEvent.click(within(history).getByRole("button", { name: "Changes in version 2" }));
      expect(within(history).getByRole("button", { name: "Changes in version 2" })).toHaveAttribute("aria-expanded", "true");
      expect(history.querySelector("del")).toHaveTextContent("Berlin");
      expect(history.querySelector("ins")).toHaveTextContent("Remote");

      fireEvent.click(within(history).getByRole("button", { name: "Restore version 1" }));
      await waitFor(() => expect(section.restore).toHaveBeenCalledWith(entry, "v1"));
    });

    it("gives focus back to the entry's menu on Hide", () => {
      renderEntry(entryWith());

      openMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "History" }));
      fireEvent.click(screen.getByRole("button", { name: "Hide" }));

      expect(screen.queryByRole("region", { name: `History of ${LABEL}` })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: `More for ${LABEL}` })).toHaveFocus();
    });

    it("keeps Restore off while a suggestion is pending, and says why", () => {
      const draft = item({ id: "v3", version: 3, status: "DRAFT", created_by: "AGENT", data: { ...DATA, location: "Berlin" } });
      renderEntry(entryWith({ drafts: [draft] }));

      openMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "History" }));

      const history = screen.getByRole("region", { name: `History of ${LABEL}` });
      expect(within(history).getByRole("button", { name: "Restore version 1" })).toBeDisabled();
      expect(within(history).getByText("Accept or undo the pending change to restore a version.")).toBeInTheDocument();
    });
  });

  describe("dates", () => {
    // A date input has no textbox role: it is found by its label.
    const startDate = (name: string) => {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${esc(name)}: `) }));
      return screen.getByLabelText(name);
    };

    it("saves nothing while a date is incomplete, and clears an optional one with Clear", async () => {
      const data = { ...DATA, end_date: "2025-01-01" };
      const { section } = renderEntry(entryWith({}, data));

      const end = startDate(n("End Date"));
      // A date input reads as empty while one of its parts is cleared.
      fireEvent.change(end, { target: { value: "" } });
      fireEvent.blur(end);
      expect(section.save).not.toHaveBeenCalled();

      startDate(n("End Date"));
      fireEvent.click(screen.getByRole("button", { name: `Clear ${n("End Date")}` }));
      await waitFor(() => expect(section.save).toHaveBeenCalledTimes(1));
      expect(savedData(section, data).end_date).toBeNull();
    });

    it("offers no Clear on a required date", () => {
      renderEntry(entryWith());

      expect(startDate(n("Start Date"))).toHaveValue("2023-08-01");
      expect(screen.queryByRole("button", { name: `Clear ${n("Start Date")}` })).not.toBeInTheDocument();
    });
  });

  describe("Improve with Curri", () => {
    const createSession = jest.fn().mockReturnValue({ sessionId: "new" });

    beforeEach(() => {
      createSession.mockClear();
      useChatSessionStore.setState({ createSessionWithInitialAction: createSession });
    });

    const improve = () => {
      openMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "Improve with Curri" }));
    };

    it("starts a new chat with the entry as its only context, even while another chat is focused", () => {
      renderEntry(entryWith());

      improve();

      expect(createSession).toHaveBeenCalledTimes(1);
      const [payload] = createSession.mock.calls[0];
      expect(payload.user_message).toBe(`Improve the Work Experience entry "${LABEL}" in my profile`);
      expect(payload.context.items).toEqual([expect.objectContaining({ type: "profile", label: LABEL, sectionType: "EXPERIENCE", canonicalId: "experience-1" })]);
      expect(useChatContextStore.getState().pendingMessage).toBeNull();
    });

    it("leaves the open chat's chips as they are, and does not add the entry to them", () => {
      for (let i = 0; i < MAX_CONTEXT_ITEMS; i++) {
        useChatContextStore.getState().addToContext(templateChatItem({ id: `t-${i}`, name: `Template ${i}` }));
      }
      const before = useChatContextStore.getState().items;
      renderEntry(entryWith());

      improve();

      // A full chat does not stop it: the entry goes to a chat of its own, and the context sent holds only the entry.
      expect(mockShowSnackbar).not.toHaveBeenCalled();
      expect(createSession).toHaveBeenCalledTimes(1);
      expect(createSession.mock.calls[0][0].context.items).toHaveLength(1);
      expect(useChatContextStore.getState().items).toBe(before);
      expect(useChatContextStore.getState().lastSentItems).toEqual([]);
    });

    it("asks about this entry, not the section, when a list entry has no name yet", () => {
      renderEntry(entryWith({}, { ...DATA, job_title: "", company_name: "" }));

      fireEvent.click(screen.getByRole("button", { name: "More for Work Experience" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Improve with Curri" }));

      expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ user_message: "Improve this Work Experience entry in my profile" }));
    });

    it("asks about the section for a single section", () => {
      const data = { name: "Maya", lastName: "Patel" };
      render(wrap(<ProfileEntry schema={aboutMeSchema as SectionSchema} sectionType="ABOUT_ME" entry={entryWith({}, data)} section={makeSection()} />));

      fireEvent.click(screen.getByRole("button", { name: "More for Maya Patel" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Improve with Curri" }));

      expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ user_message: "Improve the About Me section of my profile" }));
    });

    it("starts a chat when none is open", () => {
      useChatSessionStore.setState({ focusedSessionId: null });
      renderEntry(entryWith());

      improve();

      expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ user_message: `Improve the Work Experience entry "${LABEL}" in my profile` }));
    });
  });

  it("deletes the entry after the inline confirm", async () => {
    const entry = entryWith();
    const { section } = renderEntry(entry);

    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(screen.getByText("Delete this entry?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    await waitFor(() => expect(section.remove).toHaveBeenCalledWith(entry));
  });

  it("keeps empty fields in the page for screen readers instead of removing them", () => {
    renderEntry(entryWith());

    // Description is empty: shown only while the entry is pointed at, but never display:none.
    expect(screen.getByRole("button", { name: new RegExp(`^${esc(n("Description"))}: Description`) })).toBeInTheDocument();
  });
});
