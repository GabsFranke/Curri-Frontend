import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import AgeBadge from "../AgeBadge";
import MatchBadge from "../MatchBadge";
import SalaryDisplay from "../SalaryDisplay";
import StaleBadge from "../StaleBadge";

const NOW = new Date("2026-10-07T12:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

const chipOf = (text: string) => screen.getByText(text).closest(".MuiChip-root");

describe("MatchBadge", () => {
  it.each([
    [59, "59% Stretch", "weak", "MuiChip-colorError"],
    [60, "60% Good match", "moderate", "MuiChip-colorWarning"],
    [79, "79% Good match", "moderate", "MuiChip-colorWarning"],
    [80, "80% Strong match", "strong", "MuiChip-colorSuccess"],
  ])("score %i shows %s", (score, text, tier, colorClass) => {
    render(<MatchBadge score={score} />);
    const chip = chipOf(text);
    expect(chip).toHaveAttribute("data-tier", tier);
    expect(chip).toHaveClass(colorClass);
  });

  it("rounds and clamps the score before deriving the tier", () => {
    const { rerender } = render(<MatchBadge score={79.6} />);
    expect(screen.getByText("80% Strong match")).toBeInTheDocument();

    rerender(<MatchBadge score={130} />);
    expect(screen.getByText("100% Strong match")).toBeInTheDocument();

    rerender(<MatchBadge score={-5} />);
    expect(screen.getByText("0% Stretch")).toBeInTheDocument();
  });
});

describe("AgeBadge", () => {
  it.each([
    [0, "Today", "success", "MuiChip-colorSuccess"],
    [6, "6d ago", "success", "MuiChip-colorSuccess"],
    [7, "1w ago", "warning", "MuiChip-colorWarning"],
    [20, "2w ago", "warning", "MuiChip-colorWarning"],
    [21, "3w ago", "error", "MuiChip-colorError"],
    [65, "2mo ago", "error", "MuiChip-colorError"],
  ])("%i days old shows %s, without the word Posted", (days, text, age, colorClass) => {
    const postedDate = daysAgo(days);
    render(<AgeBadge postedDate={postedDate} now={NOW} />);
    const chip = chipOf(text);
    expect(chip).toHaveAttribute("data-age", age);
    expect(chip).toHaveClass(colorClass);
    expect(chip).not.toHaveTextContent(/posted/i);
    expect(screen.getByText(text).closest("time")).toHaveAttribute("dateTime", postedDate);
  });

  it("gives the full posted date in a tooltip that the keyboard reaches too", async () => {
    render(<AgeBadge postedDate="2026-10-04T12:00:00.000Z" now={NOW} />);
    const chip = chipOf("3d ago") as HTMLElement;
    expect(chip).toHaveAttribute("tabindex", "0");
    expect(chip).toHaveAccessibleDescription("Oct 4, 2026");
    fireEvent.mouseOver(chip);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Oct 4, 2026");
  });

  it("renders nothing for an invalid date", () => {
    const { container } = render(<AgeBadge postedDate="not a date" now={NOW} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("SalaryDisplay", () => {
  it("formats an annual range", () => {
    render(<SalaryDisplay min={120000} max={150000} currency="USD" />);
    expect(screen.getByText("$120K - $150K/yr")).toBeInTheDocument();
  });

  it("colours the salary as primary text and the fallback as secondary text", () => {
    const { rerender } = render(<SalaryDisplay min={120000} max={150000} currency="USD" />);
    expect(screen.getByText("$120K - $150K/yr")).toHaveStyle({ color: "rgba(0, 0, 0, 0.87)" });

    rerender(<SalaryDisplay fallback="Salary not listed" />);
    expect(screen.getByText("Salary not listed")).toHaveStyle({ color: "rgba(0, 0, 0, 0.6)" });
  });

  it("shows the salary per its posted period from the annualized amounts", () => {
    const { rerender } = render(<SalaryDisplay min={249_600} max={374_400} currency="PLN" period="hour" />);
    expect(screen.getByText(/^PLN.120 - 180\/hour$/)).toBeInTheDocument();

    rerender(<SalaryDisplay min={18_000_000} max={24_000_000} currency="ARS" period="month" />);
    expect(screen.getByText(/^ARS.1\.5M - 2M\/month$/)).toBeInTheDocument();

    rerender(<SalaryDisplay min={80_000} max={120_000} currency="USD" period={null} />);
    expect(screen.getByText("$80K - $120K/yr")).toBeInTheDocument();
  });

  it("makes the salary focusable with its hint as a tooltip", () => {
    const { rerender } = render(<SalaryDisplay min={80_000} currency="USD" />);
    expect(screen.getByText("From $80K/yr")).not.toHaveAttribute("tabindex");

    rerender(<SalaryDisplay min={80_000} currency="USD" period="month" hint="about $80K USD a year" />);
    const salary = screen.getByText("From $6.7K/month");
    expect(salary).toHaveAttribute("tabindex", "0");
    expect(salary).toHaveAttribute("title", "about $80K USD a year");
  });

  it("leaves out the money icon as plain text (job card)", () => {
    const { rerender } = render(<SalaryDisplay min={120000} max={150000} currency="USD" />);
    expect(screen.getByText("$120K - $150K/yr").querySelector("svg")).not.toBeNull();
    rerender(<SalaryDisplay min={120000} max={150000} currency="USD" icon={false} />);
    expect(screen.getByText("$120K - $150K/yr").querySelector("svg")).toBeNull();
  });

  it("renders nothing without a salary, or the fallback when given", () => {
    const { container, rerender } = render(<SalaryDisplay />);
    expect(container).toBeEmptyDOMElement();

    rerender(<SalaryDisplay fallback="Salary not listed" />);
    expect(screen.getByText("Salary not listed")).toBeInTheDocument();
  });
});

describe("StaleBadge", () => {
  it("describes the posted date", () => {
    render(<StaleBadge postedDate="2026-08-01T12:00:00.000Z" />);

    const chip = chipOf("May be closed");
    expect(chip).toHaveAttribute(
      "title",
      "This job may no longer accept applications. Posted Aug 1, 2026."
    );
    expect(chip).toHaveAttribute("tabindex", "0");
    expect(chip?.querySelector("svg")).toBeInTheDocument();
  });

  it("falls back when the posted date is unknown", () => {
    render(<StaleBadge postedDate="" />);

    expect(chipOf("May be closed")).toHaveAttribute(
      "title",
      "This job may no longer accept applications. Posting date unknown."
    );
  });

  it("names a past expiry date, and leaves out one still ahead", () => {
    const { unmount } = render(
      <StaleBadge postedDate="2026-08-01T12:00:00.000Z" expiresAt="2026-09-01T12:00:00.000Z" />
    );
    expect(chipOf("May be closed")).toHaveAttribute(
      "title",
      "This job may no longer accept applications. The listing expired on Sep 1, 2026. Posted Aug 1, 2026."
    );
    unmount();

    render(<StaleBadge postedDate="2026-08-01T12:00:00.000Z" expiresAt="2999-01-01T00:00:00.000Z" />);
    expect(chipOf("May be closed")).toHaveAttribute(
      "title",
      "This job may no longer accept applications. Posted Aug 1, 2026."
    );
  });

  it("ignores an unparseable expiry date", () => {
    render(<StaleBadge postedDate="2026-08-01T12:00:00.000Z" expiresAt="not a date" />);

    expect(chipOf("May be closed")).toHaveAttribute(
      "title",
      "This job may no longer accept applications. Posted Aug 1, 2026."
    );
  });
});
