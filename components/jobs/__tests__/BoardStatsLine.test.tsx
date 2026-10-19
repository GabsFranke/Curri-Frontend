import React from "react";
import { render, screen } from "@testing-library/react";
import type { BoardStats } from "@/types/jobs.types";
import BoardStatsLine, { formatCheckedDate, openJobsText } from "../BoardStatsLine";

const HOUR = 60 * 60 * 1000;
const COMPUTED_AT = "2026-10-15T20:00:00.000Z";

const stats = (checkedHoursBefore: number | null, extra: Partial<BoardStats> = {}): BoardStats => ({
  jobs: 21509,
  companies: 1966,
  checkedAt:
    checkedHoursBefore === null
      ? null
      : new Date(new Date(COMPUTED_AT).getTime() - checkedHoursBefore * HOUR).toISOString(),
  computedAt: COMPUTED_AT,
  ...extra,
});

/** The line's paragraph, whatever its children. */
const line = (container: HTMLElement) => container.querySelector("p") as HTMLElement;

describe("openJobsText", () => {
  it("writes the counts with thousands separators, in the plural or the singular", () => {
    expect(openJobsText({ jobs: 21509, companies: 1966 })).toBe("21,509 open jobs from 1,966 companies");
    expect(openJobsText({ jobs: 1, companies: 1 })).toBe("1 open job from 1 company");
    expect(openJobsText({ jobs: 0, companies: 0 })).toBe("0 open jobs from 0 companies");
  });
});

describe("formatCheckedDate", () => {
  it("writes the date in UTC, whatever the hour", () => {
    expect(formatCheckedDate("2026-10-15T23:59:00.000Z")).toBe("Oct 15, 2026");
    expect(formatCheckedDate("2026-10-16T00:01:00.000Z")).toBe("Oct 16, 2026");
  });
});

describe("BoardStatsLine", () => {
  it("says the boards are updated daily when they were checked within 36 hours of the stats", () => {
    const { container } = render(<BoardStatsLine stats={stats(35)} />);

    expect(line(container)).toHaveTextContent(
      "21,509 open jobs from 1,966 companies. Updated daily; company job boards last checked Oct 14, 2026."
    );
    expect(screen.getByText("Oct 14, 2026").tagName).toBe("TIME");
    expect(screen.getByText("Oct 14, 2026")).toHaveAttribute("dateTime", stats(35).checkedAt as string);
  });

  it("gives only the date of the last check when it is older than 36 hours", () => {
    const { container } = render(<BoardStatsLine stats={stats(37)} />);

    expect(line(container)).toHaveTextContent(
      "21,509 open jobs from 1,966 companies. Company job boards last checked Oct 14, 2026."
    );
    expect(line(container)).not.toHaveTextContent("Updated daily");
  });

  it("says the counts alone before any company job board was checked", () => {
    const { container } = render(<BoardStatsLine stats={stats(null)} />);

    expect(line(container)).toHaveTextContent(/^21,509 open jobs from 1,966 companies\.$/);
    expect(container.querySelector("time")).toBeNull();
  });

  it("leaves out a date it cannot read", () => {
    const { container } = render(<BoardStatsLine stats={stats(null, { checkedAt: "not a date" })} />);

    expect(line(container)).toHaveTextContent(/^21,509 open jobs from 1,966 companies\.$/);
  });

  it.each([null, undefined])("renders nothing without stats (%s)", (value) => {
    const { container } = render(<BoardStatsLine stats={value} />);
    expect(container).toBeEmptyDOMElement();
  });
});
