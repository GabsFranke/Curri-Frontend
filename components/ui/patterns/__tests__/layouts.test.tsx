import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import CollectionLayout from "../CollectionLayout";
import DocumentLayout from "../DocumentLayout";
import FlowLayout from "../FlowLayout";
import WorkspaceLayout from "../WorkspaceLayout";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("CollectionLayout", () => {
  it("shows the header, toolbar and cards, and no bulk bar while nothing is selected", () => {
    renderUi(
      <CollectionLayout header={<h1>CVs</h1>} toolbar={<div>toolbar</div>} bulkActions={<button type="button">Archive</button>}>
        <article>Frontend Developer</article>
      </CollectionLayout>
    );

    expect(screen.getByRole("heading", { name: "CVs" })).toBeInTheDocument();
    expect(screen.getByText("toolbar")).toBeInTheDocument();
    expect(screen.getByText("Frontend Developer")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Bulk actions" })).not.toBeInTheDocument();
  });

  it("shows the bulk bar with the count once cards are selected", () => {
    renderUi(
      <CollectionLayout header={<h1>CVs</h1>} selectedCount={2} bulkActions={<button type="button">Archive</button>}>
        <article>Frontend Developer</article>
      </CollectionLayout>
    );

    const bar = screen.getByRole("region", { name: "Bulk actions" });
    expect(bar).toHaveTextContent("2 selected");
    expect(bar).toContainElement(screen.getByRole("button", { name: "Archive" }));
  });
});

describe("WorkspaceLayout", () => {
  it("puts the inspector beside the canvas and its toolbar", () => {
    renderUi(
      <WorkspaceLayout inspector={<div>inspector</div>} toolbar={<button type="button">Finalize and PDF</button>}>
        <div>canvas</div>
      </WorkspaceLayout>
    );

    expect(screen.getByRole("complementary", { name: "Inspector" })).toHaveTextContent("inspector");
    expect(screen.getByRole("toolbar", { name: "Canvas" })).toContainElement(screen.getByRole("button", { name: "Finalize and PDF" }));
    expect(screen.getByText("canvas")).toBeInTheDocument();
  });
});

describe("DocumentLayout", () => {
  it("links each outline entry to its section", () => {
    renderUi(
      <DocumentLayout outline={[{ id: "experience", label: "Experience", count: 2 }, { id: "skills", label: "Skills" }]}>
        <section id="experience">Experience</section>
      </DocumentLayout>
    );

    const nav = screen.getByRole("navigation", { name: "Outline" });
    expect(nav.querySelectorAll("a")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Experience/ })).toHaveAttribute("href", "#experience");
    expect(screen.getByRole("link", { name: /Experience/ })).toHaveTextContent("2");
  });

  it("marks the section in view, starting with the first, and the one followed", () => {
    renderUi(
      <DocumentLayout outline={[{ id: "experience", label: "Experience" }, { id: "skills", label: "Skills" }]}>
        <section id="experience" tabIndex={-1}>Experience</section>
        <section id="skills" tabIndex={-1}>Skills</section>
      </DocumentLayout>
    );

    expect(screen.getByRole("link", { name: "Experience" })).toHaveAttribute("aria-current", "location");
    fireEvent.click(screen.getByRole("link", { name: "Skills" }));
    expect(screen.getByRole("link", { name: "Skills" })).toHaveAttribute("aria-current", "location");
    expect(screen.getByRole("link", { name: "Experience" })).not.toHaveAttribute("aria-current");
  });

  it("offers the outline as a select for narrow widths, which moves focus to the section chosen", () => {
    renderUi(
      <DocumentLayout outline={[{ id: "experience", label: "Experience", count: 2 }, { id: "skills", label: "Skills" }]}>
        <section id="experience" tabIndex={-1}>Experience</section>
        <section id="skills" tabIndex={-1}>Skills</section>
      </DocumentLayout>
    );

    // Hidden here: jsdom has no container width, so the wide outline shows.
    const select = screen.getByRole("combobox", { name: "Outline", hidden: true });
    expect(Array.from((select as HTMLSelectElement).options).map((option) => option.textContent)).toEqual(["Experience (2)", "Skills"]);
    fireEvent.change(select, { target: { value: "skills" } });

    expect(screen.getByText("Skills", { selector: "section" })).toHaveFocus();
    expect(select).toHaveValue("skills");
  });
});

describe("FlowLayout", () => {
  it("shows the header and the steps in one column", () => {
    renderUi(
      <FlowLayout header={<h1>New CV</h1>}>
        <p>Paste a posting</p>
      </FlowLayout>
    );

    expect(screen.getByRole("heading", { name: "New CV" })).toBeInTheDocument();
    expect(screen.getByText("Paste a posting")).toBeInTheDocument();
  });
});
