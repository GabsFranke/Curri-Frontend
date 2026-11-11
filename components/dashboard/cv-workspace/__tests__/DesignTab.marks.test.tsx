/**
 * The Design tab's template tiles: the marks for a photo spot and for CV fields a template leaves
 * out, the note under the tiles for the checked template, and the notice slot on top of a template's tab.
 */
import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import DesignTab from "../DesignTab";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import type { StyleVariables, Template } from "@/types/style.types";
import { pickerState, resetPickerState } from "@/components/dashboard/templates/gallery/pickerHooks.harness";

jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("@/components/dashboard/templates/gallery/pickerHooks.harness").pickerHooksMock() }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ duplicateTemplate: jest.fn(), updateTemplate: jest.fn() }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/components/dashboard/templates/TemplateThumbnail", () => ({ __esModule: true, default: () => null }));

const STYLES = { colors: {}, layout: {}, typography: {} } as unknown as StyleVariables;
const check = (missing: string[], overrides: Partial<NonNullable<Template["check"]>> = {}): Template["check"] => ({
  missing_fields: missing,
  not_editable_fields: [],
  photo: "ok",
  render_failed: false,
  ...overrides,
});

const theme = createAppTheme();
const renderCv = (templateId = "t-1") =>
  render(
    <ThemeProvider theme={theme}>
      <DesignTab
        cv={{ id: "cv-1", template_id: templateId, template: { id: templateId, name: "x", style_variables: STYLES }, style_overrides: {} } as unknown as CvWithTemplate}
        onChange={jest.fn()}
        onSave={jest.fn().mockResolvedValue(undefined)}
      />
    </ThemeProvider>
  );
const picker = () => screen.getByRole("radiogroup", { name: "Template" });
const NOTE_REST = "What you wrote stays saved and comes back on a template that shows it.";

beforeEach(() => {
  resetPickerState();
});

describe("DesignTab template tiles", () => {
  it("marks a template with a photo spot in its accessible name and with a tooltip mark outside the thumbnail", () => {
    pickerState.pages = [
      { id: "t-1", name: "Classic" },
      { id: "t-2", name: "Portrait", has_photo_spot: true },
    ];
    renderCv();

    const tile = within(picker()).getByRole("radio", { name: "Portrait, Has a photo spot" });
    expect(within(picker()).getByRole("radio", { name: "Classic" })).toBeInTheDocument();
    // The mark is a sibling of the thumbnail box (which hides every icon), not inside it.
    const mark = tile.querySelector("svg")!;
    expect(mark).toBeInTheDocument();
    const marks = mark.parentElement!.parentElement!;
    expect(marks.parentElement).toBe(tile);
    expect(within(picker()).getByRole("radio", { name: "Classic" }).querySelector("svg")).toBeNull();
  });

  it("marks a template that leaves out CV fields with a warning mark, in singular and plural", () => {
    pickerState.pages = [
      { id: "t-1", name: "Classic" },
      { id: "t-2", name: "Sparse", check: check(["summary"]) },
      { id: "t-3", name: "Sparser", check: check(["summary", "education.*.gpa"]) },
    ];
    renderCv();

    const sparse = within(picker()).getByRole("radio", { name: "Sparse, Leaves out 1 field" });
    expect(within(sparse).getByText("!")).toBeInTheDocument();
    const sparser = within(picker()).getByRole("radio", { name: "Sparser, Leaves out 2 fields" });
    expect(within(sparser).getByText("!")).toBeInTheDocument();
    expect(within(within(picker()).getByRole("radio", { name: "Classic" })).queryByText("!")).not.toBeInTheDocument();
  });

  it("puts the warning first and the camera after it when a tile has both", () => {
    pickerState.pages = [{ id: "t-1", name: "Both", has_photo_spot: true, check: check(["summary"]) }];
    renderCv();

    const tile = within(picker()).getByRole("radio", { name: "Both, Has a photo spot, Leaves out 1 field" });
    const warning = within(tile).getByText("!");
    const camera = tile.querySelector("svg")!.parentElement!;
    expect(warning.compareDocumentPosition(camera) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(warning.parentElement).toBe(camera.parentElement);
  });

  it("shows the note only for the checked template, with its fields named", () => {
    pickerState.pages = [
      { id: "t-1", name: "Classic", check: check(["certifications.*.credential_url", "education.*.gpa"]) },
      { id: "t-2", name: "Other", check: check(["summary"]) },
    ];
    renderCv("t-1");

    const note = screen.getByRole("note");
    expect(within(note).getByText("This template leaves out 2 fields")).toBeInTheDocument();
    expect(note).toHaveTextContent("Certifications: credential URL, Education: GPA");
    expect(within(note).getByText(NOTE_REST)).toBeInTheDocument();
    expect(screen.getAllByRole("note")).toHaveLength(1);
  });

  it("uses the singular for one field", () => {
    pickerState.pages = [{ id: "t-1", name: "Classic", check: check(["summary"]) }];
    renderCv();

    expect(screen.getByText("This template leaves out 1 field")).toBeInTheDocument();
  });

  it("shows no note when the checked template is clean, even if another one leaves fields out", () => {
    pickerState.pages = [
      { id: "t-1", name: "Classic", check: check([]) },
      { id: "t-2", name: "Other", check: check(["summary"]) },
    ];
    renderCv("t-1");

    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(screen.queryByText(NOTE_REST)).not.toBeInTheDocument();
  });
});

describe("DesignTab notice", () => {
  it("puts the notice of a template's tab above the line saying what the changes apply to", () => {
    render(
      <ThemeProvider theme={theme}>
        <DesignTab styles={STYLES} onStylesChange={jest.fn()} note="Editing ATS Modern." notice={<p>Check result</p>} />
      </ThemeProvider>
    );

    const notice = screen.getByText("Check result");
    const note = screen.getByText("Editing ATS Modern.");
    expect(notice.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(notice.parentElement).toBe(note.parentElement);
    expect(notice.parentElement!.firstElementChild).toBe(notice);
  });
});
