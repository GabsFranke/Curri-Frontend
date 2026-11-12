/**
 * The public footer: its link columns, and the copyright year, which a page
 * prerendered in one year and opened in the next hydrates without a mismatch.
 * The server HTML leaves the year out.
 */

import React, { act } from "react";
import { render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import Footer from "../Footer";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";

const theme = createAppTheme("dark");
/** The Footer as the app renders it, inside the theme. */
const app = () => (
  <ThemeProvider theme={theme}>
    <Footer />
  </ThemeProvider>
);

let root: Root | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  jest.useRealTimers();
});

const columnLinks = (title: string) =>
  within(screen.getByRole("heading", { name: title }).parentElement as HTMLElement)
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);

describe("Footer: copyright", () => {
  it("hydrates a page built last year and shows this year", async () => {
    // Only the clock is fake: React's scheduler keeps its real timers.
    jest.useFakeTimers({
      now: new Date("2026-12-31T12:00:00Z"),
      doNotFake: [
        "nextTick",
        "queueMicrotask",
        "setImmediate",
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
      ],
    });
    const serverHtml = renderToString(app());
    expect(serverHtml).toContain("© Curri");
    expect(serverHtml).not.toContain("2026");

    jest.setSystemTime(new Date("2027-01-02T12:00:00Z"));
    const container = document.createElement("div");
    container.innerHTML = serverHtml;
    document.body.appendChild(container);
    const recoverable = jest.fn();
    await act(async () => {
      root = hydrateRoot(container, app(), { onRecoverableError: recoverable });
    });

    expect(recoverable).not.toHaveBeenCalled();
    expect(container).toHaveTextContent("© 2027 Curri");
    container.remove();
  });
});

describe("Footer: links", () => {
  it("shows the logo linking home and the one-line description", () => {
    render(app());

    expect(screen.getByRole("link", { name: "Curri" })).toHaveAttribute("href", "/");
    expect(screen.getByText("AI resume builder and free job board.")).toBeInTheDocument();
  });

  it("lists Product: Jobs, Features, Resume builder, ATS optimization, Job search, Application tracker, Pricing", () => {
    render(app());

    expect(columnLinks("Product")).toEqual([
      ["Jobs", "/jobs"],
      ["Features", "/features"],
      ["Resume builder", "/features/resume-builder"],
      ["ATS optimization", "/features/ats-optimization"],
      ["Job search", "/features/job-search"],
      ["Application tracker", "/features/application-tracker"],
      ["Pricing", "/pricing"],
    ]);
  });

  it("lists Resources: Blog, Templates, Career coaching, Contact", () => {
    render(app());

    expect(columnLinks("Resources")).toEqual([
      ["Blog", "/blog"],
      ["Templates", "/templates"],
      ["Career coaching", "/features/career-coaching"],
      ["Contact", "mailto:contact@curri-ai.com"],
    ]);
  });

  it("lists Legal: Terms, Privacy, Refunds", () => {
    render(app());

    expect(columnLinks("Legal")).toEqual([
      ["Terms", "/terms"],
      ["Privacy", "/privacy"],
      ["Refunds", "/refund"],
    ]);
  });

  it("links neither the changelog nor the roadmap", () => {
    render(app());

    expect(screen.queryByRole("link", { name: /changelog|roadmap/i })).not.toBeInTheDocument();
  });
});
