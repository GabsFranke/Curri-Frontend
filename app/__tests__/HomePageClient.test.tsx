import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useWaitlistEnabled } from "@/hooks/useWaitlistEnabled";
import HomePageClient from "../HomePageClient";

jest.mock("@/hooks/useWaitlistEnabled", () => ({ useWaitlistEnabled: jest.fn() }));
jest.mock("@/components/landing/HeroField", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/landing/WaitlistSection", () => ({
  __esModule: true,
  default: () => <section aria-label="Waitlist" />,
}));

const mockWaitlist = useWaitlistEnabled as jest.Mock;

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
    mockWaitlist.mockReturnValue({ enabled: false });
    const { container } = renderHome();

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    for (const name of [
      "From your old CV to a sent application.",
      "368,000 open jobs, updated daily.",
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
    expect(screen.queryByRole("region", { name: "Waitlist" })).not.toBeInTheDocument();
  });

  it("gives the FAQ structured data the questions the page shows, and no video", () => {
    mockWaitlist.mockReturnValue({ enabled: false });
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

  it("shows the waitlist instead of the closing band when the waitlist is on", () => {
    mockWaitlist.mockReturnValue({ enabled: true });
    renderHome();

    expect(screen.getByRole("region", { name: "Waitlist" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your next application, tailored." })).not.toBeInTheDocument();
  });
});
