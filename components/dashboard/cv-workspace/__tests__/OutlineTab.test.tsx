import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import OutlineTab, { effectiveSectionOrder, templateRuns } from "../OutlineTab";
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

let mockHtml = COMPOSED;
jest.mock("@/hooks/useComposedTemplate", () => ({
  useComposedTemplate: () => ({ composedTemplate: { html: mockHtml } }),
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

const rows = (list?: string) =>
  (list ? within(screen.getByRole("list", { name: list })).getAllByRole("listitem") : screen.getAllByRole("listitem")).map(
    (row) => row.firstChild?.textContent
  );
const rowOf = (label: string) => screen.getByRole("button", { name: `Move ${label} up` }).closest("li") as HTMLElement;

/** A two-column template as the backend composes classic-harmony: each column is a run, its partials carry the run's index. */
const run = (keys: string[], index: number) =>
  keys
    .map((key) => `{{#*inline "cv_section_${key}_${index}"}}{{#render_section "${key}"}}<h2 class="${key}">x</h2>{{/render_section}}{{/inline}}`)
    .join("") + `{{#each (ordered_sections "${keys.join(",")}" ${index})}}{{> (lookup . "partial") ..}}{{/each}}`;
const HARMONY =
  '<header>{{#with about_me}}<h1>{{full_name}}</h1>{{/with}}</header><div class="cv-main">' +
  `<aside class="left-column">${run(["education", "skills", "languages"], 0)}</aside>` +
  `<main class="right-column">${run(["summary", "experience", "projects"], 1)}</main></div>`;

afterEach(() => {
  useDocumentEditingStore.getState().cleanupDocument(ID);
  mockHtml = COMPOSED;
});

describe("templateRuns and effectiveSectionOrder", () => {
  it("reads each column's run of sections, in the template's order, without the header", () => {
    expect(templateRuns(`{{#render_section "about_me"}}{{/render_section}}${COMPOSED}`)).toEqual([
      { name: "Sidebar", keys: ["skills"] },
      { name: "Main", keys: ["summary", "experience", "education"] },
    ]);
    expect(templateRuns(HARMONY)).toEqual([
      { name: "Sidebar", keys: ["education", "skills", "languages"] },
      { name: "Main", keys: ["summary", "experience", "projects"] },
    ]);
  });

  it("numbers the columns of a template that does not name them", () => {
    const plain = HARMONY.replace('aside class="left-column"', 'div class="left"')
      .replace("</aside>", "</div>")
      .replace('main class="right-column"', 'div class="right"')
      .replace("</main>", "</div>");
    expect(templateRuns(plain).map((item) => item.name)).toEqual(["Column 1", "Column 2"]);
    expect(templateRuns(`<div>${run(["summary", "experience"], 0)}</div>`)).toEqual([
      { name: "Column 1", keys: ["summary", "experience"] },
    ]);
  });

  it("falls back to every section in one run before the template arrives", () => {
    const [only, ...rest] = templateRuns(undefined);
    expect(rest).toHaveLength(0);
    expect(only.keys).toContain("experience");
    expect(only.keys).not.toContain("about_me");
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
  it("lists each column's sections in the page's order under its caption, with their counts", () => {
    renderOutline({ ...CV, section_order: ["education"] });

    expect(rows("Sidebar")).toEqual(["Skills"]);
    expect(rows("Main")).toEqual(["Education", "Summary", "Experience"]);
    expect(screen.getByText("Sidebar")).toBeVisible();
    expect(rowOf("Skills")).toHaveTextContent(/^Skills3 items$/);
    expect(rowOf("Experience")).toHaveTextContent(/^Experience2 items$/);
    expect(rowOf("Education")).toHaveTextContent(/^Education1 item$/);
    expect(screen.queryByText(/The template sets the order/)).not.toBeInTheDocument();
  });

  it("moves a section within its column and writes the whole order, and undo puts it back", () => {
    renderOutline();

    fireEvent.click(screen.getByRole("button", { name: "Move Summary down" }));
    expect(rows()).toEqual(["Skills", "Experience", "Summary", "Education"]);
    expect(doc().section_order).toEqual(["skills", "experience", "summary", "education"]);

    fireEvent.click(screen.getByRole("button", { name: "Move Summary up" }));
    expect(rows()).toEqual(["Skills", "Summary", "Experience", "Education"]);

    act(() => useDocumentEditingStore.getState().undo(ID));
    expect(rows()).toEqual(["Skills", "Experience", "Summary", "Education"]);
    act(() => useDocumentEditingStore.getState().undo(ID));
    expect(doc().section_order).toEqual([]);
    expect(rows()).toEqual(["Skills", "Summary", "Experience", "Education"]);
  });

  it("does nothing past either end of a column, the sidebar's top and the main column's top among them", () => {
    renderOutline();

    for (const name of ["Move Skills up", "Move Skills down", "Move Summary up", "Move Education down"]) {
      const button = screen.getByRole("button", { name });
      expect(button).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(button);
    }
    expect(screen.getByRole("button", { name: "Move Summary down" })).not.toHaveAttribute("aria-disabled");
    expect(useDocumentEditingStore.getState().getDocumentState(ID)?.history.past).toHaveLength(0);
  });

  it("shows a two-column template's columns in the order its page renders them, as ordered_sections does", () => {
    mockHtml = HARMONY;
    // languages is in the sidebar, experience in the main column
    renderOutline({ ...CV, section_order: ["languages", "experience", "skills", "summary"] });

    expect(rows("Sidebar")).toEqual(["Languages", "Skills", "Education"]);
    expect(rows("Main")).toEqual(["Experience", "Summary", "Projects"]);

    fireEvent.click(screen.getByRole("button", { name: "Move Education up" }));
    expect(rows("Sidebar")).toEqual(["Languages", "Education", "Skills"]);
    expect(rows("Main")).toEqual(["Experience", "Summary", "Projects"]);
    expect(doc().section_order).toEqual(["languages", "education", "skills", "experience", "summary", "projects"]);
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
