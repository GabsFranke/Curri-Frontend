import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import HomePageClient from "../HomePageClient";

jest.mock("@/components/landing/HeroField", () => ({ __esModule: true, default: () => null }));
// The sample session loads its files with fetch, which jsdom lacks; LiveSample.test.tsx covers it.
jest.mock("@/components/landing/LiveSample", () => ({ __esModule: true, default: () => null }));
// The page's stats have no countries, so the hero would ask the browser for them.
jest.mock("@/components/dashboard/views/jobs-for-you/hooks/useBoardStats", () => ({ useBoardStats: () => undefined }));

const STATS = {
  jobs: 368000,
  companies: 12000,
  checkedAt: null,
  computedAt: "2026-10-28T00:00:00.000Z",
};

const renderHome = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <HomePageClient boardStats={STATS} newestJobs={[]} />
    </ThemeProvider>
  );

describe("HomePageClient", () => {
  it("renders the hero, steps, job board, pricing, FAQ and the closing call to action", () => {
    const { container } = renderHome();

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    for (const name of [
      "From your old CV to a sent application.",
      "368,000 open jobs.",
      "Pay for the CVs you make.",
      "Questions people ask first.",
      "Your next application, tailored.",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(container.querySelector("#steps")).not.toBeNull();
    expect(container.querySelector("#jobs")).not.toBeNull();
    expect(container.querySelector("#pricing")).not.toBeNull();
    expect(screen.getByText("No subscription needed")).toBeInTheDocument();
  });

  it("gives the FAQ structured data the questions the page shows, and no video", () => {
    const { container } = renderHome();

    const blocks = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((script) =>
      JSON.parse(script.textContent ?? "")
    );
    const faq = blocks.find((block) => block["@type"] === "FAQPage");
    expect(faq.mainEntity).toHaveLength(4);
    for (const question of faq.mainEntity) {
      expect(screen.getByText(question.name)).toBeInTheDocument();
      expect(screen.getByText(question.acceptedAnswer.text)).toBeInTheDocument();
    }
    expect(blocks.some((block) => block["@type"] === "VideoObject")).toBe(false);
  });
});
