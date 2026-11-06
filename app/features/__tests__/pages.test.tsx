/**
 * Each feature page headlines with its product visual: the home page's diff
 * widget, its import widget or the templates visual.
 */

import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import FeaturesPage from "../page";
import AtsOptimizationPage from "../ats-optimization/page";
import CareerCoachingPage from "../career-coaching/page";
import ResumeBuilderPage from "../resume-builder/page";
import ProfessionalTemplatesPage from "../professional-templates/page";
import { loadTemplateGallery } from "../loadTemplateGallery";

jest.mock("../loadRelatedPosts", () => ({ loadRelatedPosts: jest.fn().mockResolvedValue([]) }));
jest.mock("../loadTemplateGallery", () => ({ loadTemplateGallery: jest.fn().mockResolvedValue(null) }));
jest.mock("@auth0/nextjs-auth0", () => ({ useUser: () => ({ user: undefined }) }));
jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [], total: 0, isLoading: false }) }));

const mockGallery = loadTemplateGallery as jest.Mock;
const publicTemplate = (n: number) => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: null,
  styles: [],
  has_photo_spot: false,
  card: `/features/professional-templates/images/key-${n}/card.webp`,
  pages: [],
});

const theme = createAppTheme("dark");

const renderPage = async (Page: () => Promise<React.ReactElement>) =>
  render(<ThemeProvider theme={theme}>{await Page()}</ThemeProvider>);

describe("feature page visuals", () => {
  it.each([
    ["the overview", FeaturesPage],
    ["ATS optimization", AtsOptimizationPage],
    ["career coaching", CareerCoachingPage],
  ])("%s shows the tailoring diff widget", async (_name, Page) => {
    await renderPage(Page);

    expect(screen.getByRole("tablist", { name: "Compare versions" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Changes" })).toHaveAttribute("aria-selected", "true");
  });

  it("the resume builder shows the PDF import widget", async () => {
    const { container } = await renderPage(ResumeBuilderPage);

    expect(container).toHaveTextContent("Maya_Patel_CV.pdf");
    expect(container).toHaveTextContent("Junior Frontend Developer");
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("professional templates shows the drawn templates and no gallery band when the backend cannot be read", async () => {
    mockGallery.mockResolvedValueOnce(null);
    await renderPage(ProfessionalTemplatesPage);

    expect(screen.getByRole("img", { name: "The same CV shown in three templates: Classic, Modern and Compact" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Templates" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("professional templates shows the gallery band and real templates in the hero", async () => {
    mockGallery.mockResolvedValueOnce({ data: [0, 1, 2, 3].map(publicTemplate), total: 4 });
    await renderPage(ProfessionalTemplatesPage);

    expect(screen.getByRole("img", { name: "The same CV in three templates: Template 0, Template 1 and Template 2" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "4 templates." })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Templates" })).toBeInTheDocument();
  });

  it("professional templates keeps the drawn hero with fewer than three templates", async () => {
    mockGallery.mockResolvedValueOnce({ data: [0, 1].map(publicTemplate), total: 2 });
    await renderPage(ProfessionalTemplatesPage);

    expect(screen.getByRole("img", { name: /Classic, Modern and Compact/ })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Templates" })).toBeInTheDocument();
  });
});
