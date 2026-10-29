import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { experienceSchema } from "@/config/schemas";
import type { ItemVersion, ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import ProfileEntry from "../ProfileEntry";
import type { ProfileData, ProfileEntryState } from "../useProfileSection";

jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));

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

const entryWith = (overrides: Partial<ProfileEntryState> = {}): ProfileEntryState => ({
  canonicalId: "experience-1",
  active: item(),
  drafts: [],
  versions: [version({ id: "v1", version: 1, status: "SUPERSEDED", created_by: "IMPORT" }), version({})],
  ...overrides,
});

const makeSection = () => ({
  save: jest.fn().mockResolvedValue(undefined),
  remove: jest.fn().mockResolvedValue(undefined),
  accept: jest.fn().mockResolvedValue(undefined),
  undo: jest.fn().mockResolvedValue(undefined),
  restore: jest.fn().mockResolvedValue(undefined),
});

const renderEntry = (entry: ProfileEntryState, section = makeSection()) => {
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ProfileEntry schema={experienceSchema as SectionSchema} sectionType="EXPERIENCE" entry={entry} section={section} />
    </ThemeProvider>
  );
  return section;
};

/** The data the last save sent. */
const savedData = (section: ReturnType<typeof makeSection>) => section.save.mock.calls.at(-1)?.[1] as ProfileData;

const openMenu = () => fireEvent.click(screen.getByRole("button", { name: "More for Frontend Developer, Bloom Health" }));

/** Deletes a highlight through its menu and the inline confirm. */
const deleteHighlight = (label: string) => {
  fireEvent.click(screen.getByRole("button", { name: `More for ${label}` }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
  expect(screen.getByText("Delete this highlight?")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
};

beforeEach(() => {
  useChatContextStore.getState().reset();
  useChatSessionStore.setState({ focusedSessionId: "session-1" });
});

describe("ProfileEntry", () => {
  it("edits the title in place and saves the entry", async () => {
    const section = renderEntry(entryWith());

    fireEvent.click(screen.getByRole("button", { name: /^Job Title: Frontend Developer/ }));
    const input = screen.getByRole("textbox", { name: "Job Title" });
    fireEvent.change(input, { target: { value: "Senior Frontend Developer" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(section.save).toHaveBeenCalledTimes(1));
    expect(savedData(section)).toEqual({ ...DATA, job_title: "Senior Frontend Developer" });
  });

  it("does not save a cleared required field and says why", () => {
    const section = renderEntry(entryWith());

    fireEvent.click(screen.getByRole("button", { name: /^Job Title: Frontend Developer/ }));
    const input = screen.getByRole("textbox", { name: "Job Title" });
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(section.save).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Job title is required");
  });

  it("renumbers the evidence when a highlight is deleted", async () => {
    const section = renderEntry(entryWith());

    deleteHighlight("Highlight 1");

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    expect(savedData(section)).toEqual({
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
  });

  it("keeps each highlight's evidence with it when a highlight moves", async () => {
    const section = renderEntry(entryWith());

    fireEvent.click(screen.getByRole("button", { name: "More for Highlight 3" }));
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
    const section = renderEntry(entryWith());

    fireEvent.click(screen.getByRole("button", { name: /^Metric for Highlight 2: 30% faster loads/ }));
    const input = screen.getByRole("textbox", { name: "Metric for Highlight 2" });
    fireEvent.change(input, { target: { value: "  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    const evidence = (savedData(section).metadata as { evidence: Array<Record<string, unknown>> }).evidence;
    expect(evidence.find((entry) => entry.highlight === 1)).toEqual({ highlight: 1, skills: ["Performance"] });
  });

  it("adds a skill chip under a highlight", async () => {
    const section = renderEntry(entryWith());

    fireEvent.click(screen.getByRole("button", { name: "Add a skill to Highlight 1" }));
    const input = screen.getByRole("textbox", { name: "New skill for Highlight 1" });
    fireEvent.change(input, { target: { value: "TypeScript" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(section.save).toHaveBeenCalled());
    const evidence = (savedData(section).metadata as { evidence: Array<Record<string, unknown>> }).evidence;
    expect(evidence[0]).toEqual({ highlight: 0, skills: ["React", "TypeScript"] });
  });

  it("shows a rejected save's message at the entry", async () => {
    const section = makeSection();
    section.save.mockRejectedValue(new Error("Invalid metadata. metadata.evidence.0.metric: String must contain at least 1 character(s)"));
    renderEntry(entryWith(), section);

    deleteHighlight("Highlight 1");

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid metadata. metadata.evidence.0.metric");
  });

  it("shows Curri's version as a tracked change and wires Accept and Undo", () => {
    const draft = item({
      id: "v3",
      version: 3,
      status: "DRAFT",
      created_by: "AGENT",
      data: { ...DATA, highlights: ["Built the patient portal used by 40 clinics", ...(DATA.highlights as string[]).slice(1)] },
    });
    const entry = entryWith({ drafts: [draft] });
    const section = renderEntry(entry);

    expect(screen.getByText("Suggested by Curri · Key Achievements")).toBeInTheDocument();
    expect(document.querySelector("del")).toHaveTextContent("Built the patient portal");
    expect(document.querySelector("ins")).toHaveTextContent("Built the patient portal used by 40 clinics");
    // The entry's own text waits until the suggestion is settled.
    expect(screen.getByRole("button", { name: /^Job Title: Frontend Developer/ })).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(section.accept).toHaveBeenCalledWith(entry, draft);
  });

  it("Undo drops Curri's version", async () => {
    const draft = item({ id: "v3", version: 3, status: "DRAFT", created_by: "AGENT", data: { ...DATA, location: "Berlin" } });
    const entry = entryWith({ drafts: [draft] });
    const section = renderEntry(entry);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(section.undo).toHaveBeenCalledWith(entry, draft));
  });

  it("opens the history inline and restores an earlier version", async () => {
    const entry = entryWith();
    const section = renderEntry(entry);

    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "History" }));

    const history = screen.getByRole("region", { name: "History" });
    expect(within(history).getByText("Current")).toBeInTheDocument();
    expect(within(history).getByText(/Imported/)).toBeInTheDocument();
    fireEvent.click(within(history).getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(section.restore).toHaveBeenCalledWith(entry, "v1"));
  });

  it("Improve with Curri puts the entry in the chat and sends a request through the open chat", () => {
    renderEntry(entryWith());

    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Improve with Curri" }));

    const { activeContext, pendingMessage } = useChatContextStore.getState();
    expect(activeContext).toMatchObject({ type: "profile", label: "Frontend Developer, Bloom Health" });
    expect(pendingMessage).toBe('Improve the Work Experience entry "Frontend Developer, Bloom Health" in my profile');
  });

  it("Improve with Curri starts a chat when none is open", () => {
    const createSession = jest.fn().mockReturnValue({ sessionId: "new" });
    useChatSessionStore.setState({ focusedSessionId: null, createSessionWithInitialAction: createSession });
    renderEntry(entryWith());

    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Improve with Curri" }));

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({ user_message: 'Improve the Work Experience entry "Frontend Developer, Bloom Health" in my profile' })
    );
  });

  it("deletes the entry after the inline confirm", async () => {
    const entry = entryWith();
    const section = renderEntry(entry);

    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(screen.getByText("Delete this entry?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    await waitFor(() => expect(section.remove).toHaveBeenCalledWith(entry));
  });
});
