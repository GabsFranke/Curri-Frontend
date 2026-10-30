import React from "react";
import { render, screen } from "@testing-library/react";
import HeroSection from "../HeroSection";

jest.mock("@/hooks/useWaitlistEnabled", () => ({ useWaitlistEnabled: () => ({ enabled: false }) }));
jest.mock("@/components/common/VideoPlayer", () => ({
  __esModule: true,
  default: () => null,
}));

const STATS = {
  jobs: 21509,
  companies: 1966,
  checkedAt: "2026-10-15T06:30:00.000Z",
  computedAt: "2026-10-15T20:00:00.000Z",
};

describe("HeroSection", () => {
  it("links the job board's size to /jobs", () => {
    render(<HeroSection boardStats={STATS} />);

    const link = screen.getByRole("link", { name: "21,509 open jobs from 1,966 companies" });
    expect(link).toHaveAttribute("href", "/jobs");
    expect(link.closest("p")).toHaveTextContent(
      /^Browse 21,509 open jobs from 1,966 companies on our free job board\.$/
    );
  });

  it.each([null, undefined])("says nothing about the job board without its stats (%s)", (value) => {
    render(<HeroSection boardStats={value} />);

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/open jobs from/)).not.toBeInTheDocument();
  });
});
