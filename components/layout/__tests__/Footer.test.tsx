/**
 * The footer's copyright year: a page prerendered in one year and opened in
 * the next hydrates without a mismatch and shows the browser's year. The
 * server HTML leaves the year out.
 */

import React, { act } from "react";
import { render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import Footer from "../Footer";

let root: Root | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  jest.useRealTimers();
});

describe("Footer", () => {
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
    const serverHtml = renderToString(<Footer />);
    expect(serverHtml).toContain("© Curri. All rights reserved.");

    jest.setSystemTime(new Date("2027-01-02T12:00:00Z"));
    const container = document.createElement("div");
    container.innerHTML = serverHtml;
    document.body.appendChild(container);
    const recoverable = jest.fn();
    await act(async () => {
      root = hydrateRoot(container, <Footer />, { onRecoverableError: recoverable });
    });

    expect(recoverable).not.toHaveBeenCalled();
    expect(container).toHaveTextContent("© 2027 Curri. All rights reserved.");
    container.remove();
  });
});

describe("Footer links", () => {
  it("links the job board first under Product", () => {
    render(<Footer />);

    const product = within(screen.getByText("Product").parentElement as HTMLElement);
    const links = product.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
    expect(links[0]).toEqual(["Job Board", "/jobs"]);
  });

  it("links the blog first under Resources", () => {
    render(<Footer />);

    const resources = within(screen.getByText("Resources").parentElement as HTMLElement);
    const links = resources.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
    expect(links[0]).toEqual(["Blog", "/blog"]);
  });
});
