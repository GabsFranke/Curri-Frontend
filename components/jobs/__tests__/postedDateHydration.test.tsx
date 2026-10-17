/**
 * Posted dates on server-rendered job pages: the server and the browser
 * usually sit in different time zones, so the server HTML and the hydration
 * render use UTC, and the browser's own date shows right after hydration.
 */

import React, { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import AgeBadge from "../AgeBadge";
import JobFactsGrid from "../JobFactsGrid";
import StaleBadge from "../StaleBadge";
import type { JobListing } from "@/types/jobs.types";

const NOW = new Date("2026-10-07T12:00:00.000Z");
const POSTED = "2026-10-05T00:00:00.000Z";

const job: JobListing = {
  id: "job-1",
  source: "fixture",
  title: "Engineer",
  company: "Globex",
  description: "",
  url: "",
  location: "",
  postedDate: POSTED,
};

// A browser west of UTC: its local date is the day before the UTC one.
const originalToLocaleDateString = Date.prototype.toLocaleDateString;
beforeEach(() => {
  jest.spyOn(Date.prototype, "toLocaleDateString").mockImplementation(function (this: Date, locales, options) {
    return options?.timeZone === "UTC"
      ? originalToLocaleDateString.call(this, locales, options)
      : `local ${originalToLocaleDateString.call(this, locales, { ...options, timeZone: "America/Los_Angeles" })}`;
  });
});

let root: Root | null = null;
let container: HTMLElement;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  jest.restoreAllMocks();
});

async function hydrate(element: React.ReactElement) {
  const serverHtml = renderToString(element);
  container = document.createElement("div");
  container.innerHTML = serverHtml;
  document.body.appendChild(container);
  const recoverable = jest.fn();
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  await act(async () => {
    root = hydrateRoot(container, element, { onRecoverableError: recoverable });
  });
  const mismatches = consoleError.mock.calls.filter((args) => /hydrat|did not match/i.test(String(args[0])));
  consoleError.mockRestore();
  return { serverHtml, recoverable, mismatches };
}

describe("posted dates on a server-rendered page", () => {
  it("JobFactsGrid: UTC date in the server HTML, the browser's after hydration", async () => {
    const { serverHtml, recoverable, mismatches } = await hydrate(<JobFactsGrid job={job} now={NOW} />);

    expect(serverHtml).toContain("Oct 5, 2026");
    expect(recoverable).not.toHaveBeenCalled();
    expect(mismatches).toEqual([]);
    expect(container).toHaveTextContent("local Oct 4, 2026 (2d ago)");
  });

  it("AgeBadge: UTC date in the server HTML's tooltip text, the browser's after hydration", async () => {
    const { serverHtml, recoverable, mismatches } = await hydrate(<AgeBadge postedDate={POSTED} now={NOW} />);

    expect(serverHtml).toContain('title="Oct 5, 2026"');
    expect(recoverable).not.toHaveBeenCalled();
    expect(mismatches).toEqual([]);
    expect(container.querySelector(".MuiChip-root")).toHaveAttribute("title", "local Oct 4, 2026");
  });

  it("StaleBadge: UTC date in the server HTML's tooltip text, the browser's after hydration", async () => {
    const { serverHtml, recoverable, mismatches } = await hydrate(<StaleBadge postedDate={POSTED} />);

    expect(serverHtml).toContain("Posted Oct 5, 2026.");
    expect(recoverable).not.toHaveBeenCalled();
    expect(mismatches).toEqual([]);
    expect(container.querySelector(".MuiChip-root")?.getAttribute("title")).toContain("Posted local Oct 4, 2026.");
  });
});
