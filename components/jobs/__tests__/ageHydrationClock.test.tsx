/**
 * Posting age on a server-rendered page: the server renders at one clock and
 * the browser hydrates later (or with a different clock). The first client
 * render must match the server HTML, whatever the clocks say.
 */

import React, { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import AgeBadge from "../AgeBadge";
import JobFactsGrid from "../JobFactsGrid";
import StaleBadge from "../StaleBadge";
import type { JobListing } from "@/types/jobs.types";

// Posted 6 days and 23h 59m 58s before the server renders: "6d ago", green.
// Five seconds later the browser hydrates: "1w ago", amber.
const POSTED = "2026-10-08T12:00:00.000Z";
const SERVER_CLOCK = new Date("2026-10-15T11:59:58.000Z");
const BROWSER_CLOCK = new Date("2026-10-15T12:00:03.000Z");
const EXPIRES_AT = "2026-10-15T12:00:00.000Z";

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

let root: Root | null = null;
let container: HTMLElement;

beforeEach(() => {
  jest.useFakeTimers({ now: SERVER_CLOCK });
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function hydrateLater(element: React.ReactElement) {
  const serverHtml = renderToString(element);
  jest.setSystemTime(BROWSER_CLOCK);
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

describe("posting age when the clock moves between the server render and hydration", () => {
  it("AgeBadge hydrates without a mismatch, then shows the relative age", async () => {
    const { recoverable, mismatches } = await hydrateLater(<AgeBadge postedDate={POSTED} />);

    expect(recoverable).not.toHaveBeenCalled();
    expect(mismatches).toEqual([]);
    expect(container).toHaveTextContent("1w ago");
    expect(container.querySelector(".MuiChip-root")).toHaveAttribute("data-age", "warning");
  });

  it("JobFactsGrid hydrates without a mismatch, then shows the relative age", async () => {
    const { recoverable, mismatches } = await hydrateLater(<JobFactsGrid job={job} />);

    expect(recoverable).not.toHaveBeenCalled();
    expect(mismatches).toEqual([]);
    expect(container).toHaveTextContent("(1w ago)");
  });

  it("StaleBadge hydrates without a mismatch, then names the passed expiry", async () => {
    const { recoverable, mismatches } = await hydrateLater(<StaleBadge postedDate={POSTED} expiresAt={EXPIRES_AT} />);

    expect(recoverable).not.toHaveBeenCalled();
    expect(mismatches).toEqual([]);
    expect(container.querySelector(".MuiChip-root")?.getAttribute("title")).toContain("The listing expired on");
  });
});
