import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import FilterChips from "../FilterChips";
import type { JobSearchFilters } from "@/types/jobs.types";

const renderChips = (
  value: JobSearchFilters,
  props: Partial<React.ComponentProps<typeof FilterChips>> = {}
) => {
  const onFilterChange = jest.fn();
  render(
    <FilterChips
      value={value}
      onFilterChange={onFilterChange}
      sources={["jsearch", "fixture"]}
      {...props}
    />
  );
  return onFilterChange;
};

const toggle = (name: string | RegExp) => screen.getByRole("button", { name });

describe("FilterChips", () => {
  it("turns remote on and keeps the other filters", () => {
    const onFilterChange = renderChips({ sources: ["jsearch"], salaryMin: 80000 });

    expect(toggle("Remote only")).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle("Remote only"));

    expect(onFilterChange).toHaveBeenCalledWith({
      sources: ["jsearch"],
      salaryMin: 80000,
      remote: true,
    });
  });

  it("removes the remote key when turned off", () => {
    const onFilterChange = renderChips({ remote: true, matchTier: "strong" });

    expect(toggle("Remote only")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(toggle("Remote only"));

    expect(onFilterChange).toHaveBeenCalledWith({ matchTier: "strong" });
  });

  it("adds and removes sources in multiple mode", () => {
    const onFilterChange = renderChips({ sources: ["jsearch"] });
    const sources = screen.getByRole("group", { name: "Source" });

    fireEvent.click(within(sources).getByRole("button", { name: "Fixture" }));
    expect(onFilterChange).toHaveBeenLastCalledWith({ sources: ["jsearch", "fixture"] });

    fireEvent.click(within(sources).getByRole("button", { name: "JSearch" }));
    expect(onFilterChange).toHaveBeenLastCalledWith({});
  });

  it("keeps a single source in single mode", () => {
    const onFilterChange = renderChips({ sources: ["jsearch"] }, { sourceSelection: "single" });

    fireEvent.click(toggle("Fixture"));
    expect(onFilterChange).toHaveBeenLastCalledWith({ sources: ["fixture"] });
  });

  it("hides the source group with fewer than two sources", () => {
    renderChips({}, { sources: ["jsearch"] });
    expect(screen.queryByRole("group", { name: "Source" })).not.toBeInTheDocument();
  });

  it("sets and clears the minimum salary from the menu", () => {
    const onFilterChange = renderChips({ remote: true });

    fireEvent.click(toggle("Any salary"));
    fireEvent.click(screen.getByRole("menuitem", { name: "From $100K/yr" }));
    expect(onFilterChange).toHaveBeenLastCalledWith({ remote: true, salaryMin: 100000 });
  });

  it("clears the salary when Any salary is chosen", () => {
    const onFilterChange = renderChips({ salaryMin: 80000 });

    fireEvent.click(toggle("From $80K/yr"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Any salary" }));
    expect(onFilterChange).toHaveBeenLastCalledWith({});
  });

  it("hides the salary menu for an empty salaryOptions list", () => {
    renderChips({}, { salaryOptions: [] });
    expect(screen.queryByRole("group", { name: "Minimum salary" })).not.toBeInTheDocument();
  });

  it("hides the match tier group unless showMatchTier is set", () => {
    renderChips({});
    expect(screen.queryByRole("group", { name: "Match tier" })).not.toBeInTheDocument();
  });

  it("selects and deselects a match tier", () => {
    const onFilterChange = renderChips({ matchTier: "moderate" }, { showMatchTier: true });
    const tiers = screen.getByRole("group", { name: "Match tier" });

    expect(within(tiers).getByRole("button", { name: "Moderate 60-79" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    fireEvent.click(within(tiers).getByRole("button", { name: "Strong 80+" }));
    expect(onFilterChange).toHaveBeenLastCalledWith({ matchTier: "strong" });

    fireEvent.click(within(tiers).getByRole("button", { name: "Moderate 60-79" }));
    expect(onFilterChange).toHaveBeenLastCalledWith({});

    expect(within(tiers).getByRole("button", { name: "Weak under 60" })).toBeInTheDocument();
  });

  it("clears every filter", () => {
    const onFilterChange = renderChips({ remote: true, sources: ["fixture"], salaryMin: 50000 });

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onFilterChange).toHaveBeenCalledWith({});
  });

  it("does not offer Clear filters when nothing is active", () => {
    renderChips({});
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });
});
