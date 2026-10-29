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

jest.mock("../loadRelatedPosts", () => ({ loadRelatedPosts: jest.fn().mockResolvedValue([]) }));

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

  it("professional templates shows the three templates", async () => {
    await renderPage(ProfessionalTemplatesPage);

    expect(screen.getByRole("img", { name: /three templates/ })).toBeInTheDocument();
  });
});
