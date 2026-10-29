import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import OutlineTab, { effectiveSectionOrder, templateSectionOrder } from "../OutlineTab";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { selectDocument } from "@/store/documentEditingStore/selectors";
import type { DocumentData } from "@/store/documentEditingStore/types";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

// A two-column template as the backend composes it: the sidebar's skills, then the main column.
const COMPOSED =
  '<aside>{{#render_section "skills"}}{{/render_section}}</aside><main>' +
  '{{#*inline "cv_section_summary"}}{{#render_section "summary"}}<p>{{summary}}</p>{{/render_section}}{{/inline}}' +
  '{{#*inline "cv_section_experience"}}{{#render_section "experience"}}{{/render_section}}{{/inline}}' +
  '{{#*inline "cv_section_education"}}{{#render_section "education"}}{{/render_section}}{{/inline}}' +
  '{{#each (ordered_sections "summary,experience,education")}}{{> (lookup . "partial") ..}}{{/each}}</main>';

jest.mock("@/hooks/useComposedTemplate", () => ({
  useComposedTemplate: () => ({ composedTemplate: { html: COMPOSED } }),
}));

const ID = "cv-outline";
const CV = {
  id: ID,
  template_id: "t-1",
  template: { id: "t-1", name: "Harmony", style_variables: {} },
  preview_content: {
    summary: "Frontend engineer",
    experience: [{ job_title: "Developer" }, { job_title: "Intern" }],
    education: [{ institution_name: "NYU" }],
    skills: { categorized: [{ category_name: "Frontend", skill_list: ["React", "CSS", "HTML"] }] },
  },
  section_visibility: { summary: true, experience: true, education: true, skills: true },
  section_order: [],
  style_overrides: {},
} as unknown as CvWithTemplate;

const doc = () => useDocumentEditingStore.getState().getDocumentState(ID)?.current as CvWithTemplate;

/** The tab as the workspace wires it: changes go through the editing store and its history. */
function Connected() {
  const cv = useDocumentEditingStore(selectDocument(ID)) as CvWithTemplate | null;
  if (!cv) return null;
  return <OutlineTab cv={cv} onChange={(updates) => useDocumentEditingStore.getState().updateDocument(ID, updates)} />;
}

const renderOutline = (cv: CvWithTemplate = CV) => {
  useDocumentEditingStore.getState().initializeDocument(ID, cv as unknown as DocumentData, "cv");
  return render(
    <ThemeProvider theme={createAppTheme()}>
      <Connected />
    </ThemeProvider>
  );
};

const rows = () =>
  within(screen.getByRole("list", { name: "Sections" }))
    .getAllByRole("listitem")
    .map((row) => row.firstChild?.textContent);

afterEach(() => useDocumentEditingStore.getState().cleanupDocument(ID));

describe("templateSectionOrder and effectiveSectionOrder", () => {
  it("reads the sections a template places, in its order, without the header", () => {
    expect(templateSectionOrder(`{{#render_section "about_me"}}{{/render_section}}${COMPOSED}`)).toEqual([
      "skills",
      "summary",
      "experience",
      "education",
    ]);
  });

  it("puts the CV's own order first, then the rest in the template's order", () => {
    const template = ["skills", "summary", "experience", "education"];
    expect(effectiveSectionOrder([], template)).toEqual(template);
    expect(effectiveSectionOrder(["education", "hobbies", "education", 3], template)).toEqual([
      "education",
      "skills",
      "summary",
      "experience",
    ]);
    expect(effectiveSectionOrder(null, template)).toEqual(template);
  });
});

describe("OutlineTab", () => {
  it("lists the sections in the page's order with their counts, without the old copy", () => {
    renderOutline({ ...CV, section_order: ["education"] });

    expect(rows()).toEqual(["Education", "Skills", "Summary", "Experience"]);
    expect(screen.getByLabelText("3 items")).toHaveTextContent("3");
    expect(screen.getByLabelText("2 items")).toHaveTextContent("2");
    expect(screen.queryByText(/The template sets the order/)).not.toBeInTheDocument();
  });

  it("moves a section and writes the whole order, and undo puts it back", () => {
    renderOutline();

    fireEvent.click(screen.getByRole("button", { name: "Move Summary down" }));
    expect(rows()).toEqual(["Skills", "Experience", "Summary", "Education"]);
    expect(doc().section_order).toEqual(["skills", "experience", "summary", "education"]);

    fireEvent.click(screen.getByRole("button", { name: "Move Summary up" }));
    fireEvent.click(screen.getByRole("button", { name: "Move Summary up" }));
    expect(rows()).toEqual(["Summary", "Skills", "Experience", "Education"]);

    act(() => useDocumentEditingStore.getState().undo(ID));
    expect(rows()).toEqual(["Skills", "Summary", "Experience", "Education"]);
    act(() => useDocumentEditingStore.getState().undo(ID));
    act(() => useDocumentEditingStore.getState().undo(ID));
    expect(doc().section_order).toEqual([]);
    expect(rows()).toEqual(["Skills", "Summary", "Experience", "Education"]);
  });

  it("does nothing past either end", () => {
    renderOutline();

    const up = screen.getByRole("button", { name: "Move Skills up" });
    expect(up).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(up);
    fireEvent.click(screen.getByRole("button", { name: "Move Education down" }));
    expect(useDocumentEditingStore.getState().getDocumentState(ID)?.history.past).toHaveLength(0);
  });

  it("hides and shows a section, dims it while hidden, and undo shows it again", () => {
    renderOutline();
    const eye = screen.getByRole("button", { name: "Show Education" });
    const row = eye.closest("li") as HTMLElement;
    expect(eye).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(eye);
    expect(doc().section_visibility).toEqual(expect.objectContaining({ education: false, summary: true }));
    expect(eye).toHaveAttribute("aria-pressed", "false");
    expect(row).toHaveStyle({ opacity: "0.55" });

    act(() => useDocumentEditingStore.getState().undo(ID));
    expect(doc().section_visibility).toEqual(expect.objectContaining({ education: true }));
    expect(screen.getByRole("button", { name: "Show Education" })).toHaveAttribute("aria-pressed", "true");
    expect(row).toHaveStyle({ opacity: "1" });
  });

  it("keeps Experience on the page", () => {
    renderOutline();

    expect(screen.getByRole("button", { name: "Experience is always shown" })).toBeDisabled();
  });
});
