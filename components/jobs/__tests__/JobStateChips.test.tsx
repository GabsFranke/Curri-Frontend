import React from "react";
import { render, screen } from "@testing-library/react";
import JobStateChips from "../JobStateChips";
import type { JobState } from "@/types/jobs.types";

const emptyState: JobState = {
  firstFoundAt: "2026-10-01T12:00:00.000Z",
  lastFoundAt: "2026-10-06T12:00:00.000Z",
  seenAt: null,
  savedAt: null,
  hiddenAt: null,
  appliedAt: null,
  tailoredCvId: null,
};

const chipOf = (text: string) => screen.getByText(text).closest(".MuiChip-root") as HTMLElement;

describe("JobStateChips", () => {
  it("renders nothing when no state is set (seen alone is not a state chip)", () => {
    const { container } = render(
      <JobStateChips state={{ ...emptyState, seenAt: "2026-10-06T13:00:00.000Z" }} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["Saved", { savedAt: "2026-10-05T12:00:00.000Z" }],
    ["Applied", { appliedAt: "2026-10-05T12:00:00.000Z" }],
    ["Hidden", { hiddenAt: "2026-10-05T12:00:00.000Z" }],
    ["Tailored", { tailoredCvId: "cv-1" }],
  ] as const)("shows only %s for that state", (label, patch) => {
    render(<JobStateChips state={{ ...emptyState, ...patch }} />);

    for (const other of ["Saved", "Applied", "Hidden", "Tailored"]) {
      if (other === label) continue;
      expect(screen.queryByText(other)).not.toBeInTheDocument();
    }
    // Text label plus icon: colour is never the only signal.
    const chip = chipOf(label);
    expect(chip.querySelector("svg")).toBeInTheDocument();
  });

  it("renders every set state as its own chip", () => {
    render(
      <JobStateChips
        state={{
          ...emptyState,
          savedAt: "2026-10-05T12:00:00.000Z",
          appliedAt: "2026-10-06T12:00:00.000Z",
          hiddenAt: "2026-10-06T12:00:00.000Z",
          tailoredCvId: "cv-1",
        }}
      />
    );

    const labels = ["Saved", "Applied", "Tailored", "Hidden"];
    const chips = labels.map(chipOf);
    expect(new Set(chips).size).toBe(4);
  });
});
