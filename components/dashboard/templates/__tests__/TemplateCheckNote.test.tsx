import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import TemplateCheckNote from "../TemplateCheckNote";
import type { TemplateCheck } from "@/types/style.types";

const CLEAN: TemplateCheck = { missing_fields: [], not_editable_fields: [], photo: "ok", render_failed: false };

const renderNote = (check: Partial<TemplateCheck> | null | undefined) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <TemplateCheckNote check={check === null || check === undefined ? check : { ...CLEAN, ...check }} />
    </ThemeProvider>
  );

const listItems = () => within(screen.getByRole("list")).getAllByRole("listitem").map((item) => item.textContent);

describe("TemplateCheckNote", () => {
  it.each([
    ["no check", undefined],
    ["a template not checked", null],
    ["a clean check", {}],
    ["a template without a photo spot", { photo: "none" as const }],
  ])("renders nothing for %s", (_name, check) => {
    const { container } = renderNote(check);

    expect(container).toBeEmptyDOMElement();
  });

  it("lists the fields it leaves out, one name per line, with the plural heading", () => {
    renderNote({ missing_fields: ["certifications.*.credential_url", "education.*.gpa"] });

    expect(screen.getByText("2 CV fields do not show on this template")).toBeInTheDocument();
    expect(screen.getByText("Someone using it would not see what they wrote here:")).toBeInTheDocument();
    expect(listItems()).toEqual(["Certifications: credential URL", "Education: GPA"]);
  });

  it("uses the singular heading for one field", () => {
    renderNote({ missing_fields: ["summary"] });

    expect(screen.getByText("1 CV field does not show on this template")).toBeInTheDocument();
    expect(listItems()).toEqual(["Summary"]);
  });

  it("lists the fields that show but cannot be edited on the page", () => {
    renderNote({ not_editable_fields: ["about_me.links.*.key"] });

    expect(screen.getByText("These show but cannot be edited on the page:")).toBeInTheDocument();
    expect(listItems()).toEqual(["About me: links key"]);
    expect(screen.queryByText(/do not show on this template/)).not.toBeInTheDocument();
  });

  it.each([
    ["hidden" as const, "The photo spot cannot be seen."],
    ["covered" as const, "Something sits on top of the photo spot, so it cannot be clicked to change the photo."],
    ["not_editable" as const, "The photo spot is not set up so the photo can be changed."],
    ["as_text" as const, "The photo spot is not set up so the photo can be changed."],
  ])("says what is wrong with a photo spot that is %s", (photo, sentence) => {
    renderNote({ photo });

    expect(screen.getByText(sentence)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("says only that the template does not render when it does not", () => {
    renderNote({ render_failed: true, missing_fields: ["summary"], photo: "hidden" });

    const note = screen.getByRole("note");
    expect(note).toHaveTextContent(/^This template does not render\.$/);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("only informs: it has no buttons", () => {
    renderNote({ missing_fields: ["summary"], not_editable_fields: ["education.*.gpa"], photo: "covered" });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
