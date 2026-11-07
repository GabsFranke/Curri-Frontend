import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import TemplateSampleTab from "../TemplateSampleTab";
import {
  TemplatePreviewProvider,
  useTemplatePreviewStore,
} from "@/store/templatePreview/TemplatePreviewProvider";
import { selectSample } from "@/store/templatePreview/selectors";
import type { SamplePersona } from "@/lib/api/templates";

const PERSONAS: SamplePersona[] = [
  { id: "maya-chen", full_name: "Maya Chen", target_job_title: "Senior Product Designer", avatar: "data:image/webp;base64,AAAA" },
  { id: "amara-nwosu", full_name: "Amara Nwosu", target_job_title: "ICU Registered Nurse", avatar: null },
  { id: "chloe-dubois", full_name: "Chloé Dubois", target_job_title: "Junior Data Analyst", avatar: null },
];

let mockPersonas: {
  personas: SamplePersona[] | null;
  defaultPersona: string | null;
  defaultSections: Record<string, boolean> | null;
  error: Error | null;
};
jest.mock("@/hooks/useSamplePersonas", () => ({
  useSamplePersonas: () => mockPersonas,
}));

jest.mock("@/hooks/useComposedTemplate", () => ({
  useComposedTemplate: () => ({
    composedTemplate: {
      html:
        '{{#*inline "cv_section_summary"}}{{/inline}}{{#*inline "cv_section_experience"}}{{/inline}}' +
        '{{#*inline "cv_section_languages"}}{{/inline}}{{#*inline "cv_section_projects"}}{{/inline}}' +
        '{{#each (ordered_sections "summary,experience,languages,projects")}}{{> (lookup . "partial") ..}}{{/each}}',
    },
  }),
}));

/** What the preview would ask for, shown so the tests can read it. */
function SampleProbe() {
  const sample = useTemplatePreviewStore(selectSample);
  return <output data-testid="sample">{JSON.stringify(sample)}</output>;
}

const renderTab = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <TemplatePreviewProvider config={{ storeId: "sample-tab-test" }}>
        <TemplateSampleTab templateId="tpl-1" />
        <SampleProbe />
      </TemplatePreviewProvider>
    </ThemeProvider>
  );

const sample = () => JSON.parse(screen.getByTestId("sample").textContent ?? "{}");

describe("TemplateSampleTab", () => {
  beforeEach(() => {
    mockPersonas = {
      personas: PERSONAS,
      defaultPersona: "amara-nwosu",
      defaultSections: { about_me: true, summary: true, experience: true, projects: false, languages: false },
      error: null,
    };
  });

  it("checks the template's own person until another is picked, and names them", () => {
    renderTab();

    const group = screen.getByRole("radiogroup", { name: "Person" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Amara Nwosu, ICU Registered Nurse" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("ICU Registered Nurse", { selector: "p" })).toBeInTheDocument();
    expect(sample().persona).toBeNull();
  });

  it("shows a face when there is one, and the initials when not", () => {
    renderTab();

    const maya = screen.getByRole("radio", { name: "Maya Chen, Senior Product Designer" });
    expect(maya.querySelector("img")).toHaveAttribute("src", PERSONAS[0].avatar);
    expect(screen.getByRole("radio", { name: "Chloé Dubois, Junior Data Analyst" })).toHaveTextContent("CD");
  });

  it("picks a person on click, and moves the choice with the arrow keys", () => {
    renderTab();

    fireEvent.click(screen.getByRole("radio", { name: "Maya Chen, Senior Product Designer" }));
    expect(sample().persona).toBe("maya-chen");

    fireEvent.keyDown(screen.getByRole("radiogroup", { name: "Person" }), { key: "ArrowLeft" });
    expect(sample().persona).toBe("chloe-dubois");
    expect(screen.getByRole("radio", { name: "Chloé Dubois, Junior Data Analyst" })).toHaveFocus();
  });

  it("shows and hides a section of the sample, and puts everything back", () => {
    renderTab();
    const reset = screen.getByRole("button", { name: "Back to the template's sample" });
    expect(reset).toBeDisabled();

    // Languages starts hidden, as on a new CV
    fireEvent.click(screen.getByRole("button", { name: "Show Languages" }));
    expect(sample().section_visibility.languages).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Move Languages up" }));
    expect(sample().section_order).toEqual(["summary", "languages", "experience", "projects"]);

    fireEvent.click(reset);
    expect(sample()).toEqual({ persona: null, section_visibility: {}, section_order: [] });
  });

  it("shows the sample's own default sections: Projects off, though a new CV has it on", () => {
    renderTab();

    expect(screen.getByRole("button", { name: "Show Projects" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Show Summary" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Show Projects" }));
    expect(sample().section_visibility.projects).toBe(true);
  });

  it("takes picking the template's own person as no change", () => {
    renderTab();

    fireEvent.click(screen.getByRole("radio", { name: "Maya Chen, Senior Product Designer" }));
    fireEvent.click(screen.getByRole("radio", { name: "Amara Nwosu, ICU Registered Nurse" }));

    expect(sample().persona).toBeNull();
    expect(screen.getByRole("button", { name: "Back to the template's sample" })).toBeDisabled();
  });

  it("shows no sections until their defaults arrive, so the eyes never disagree with the page", () => {
    mockPersonas = { personas: null, defaultPersona: null, defaultSections: null, error: null };
    renderTab();

    expect(screen.queryByRole("button", { name: "Show Languages" })).not.toBeInTheDocument();
  });

  it("says so when the people and sections cannot load", () => {
    mockPersonas = { personas: null, defaultPersona: null, defaultSections: null, error: new Error("down") };
    renderTab();

    expect(screen.getByText(/Could not load the people and sections/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show Languages" })).not.toBeInTheDocument();
  });
});
