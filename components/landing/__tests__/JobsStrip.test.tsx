import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { FeedItem } from "@/types/jobs.types";
import JobsStrip from "../JobsStrip";

const item = (id: string, overrides: Partial<FeedItem["job"]> = {}): FeedItem =>
  ({
    postingId: `posting-${id}`,
    job: {
      id,
      source: "greenhouse",
      title: `Frontend Engineer ${id}`,
      company: `Company ${id}`,
      description: "A long description that the strip leaves out.",
      url: "https://jobs.example.com/apply",
      location: "Remote",
      postedDate: "2026-10-27T00:00:00.000Z",
      descriptionComplete: false,
      ...overrides,
    },
    state: "new",
    isNew: true,
    isStale: false,
    match: null,
    scoreOutdated: false,
    outdatedReason: null,
    requirements: null,
  }) as unknown as FeedItem;

const renderStrip = (items: FeedItem[], jobs: number | null = 368000) =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <JobsStrip jobs={jobs} items={items} />
    </ThemeProvider>
  );

describe("JobsStrip", () => {
  it("shows the newest jobs as job cards linking to their pages, with Tailor CV and a safe Apply", () => {
    renderStrip([item("a"), item("b", { url: "javascript:alert(1)" })]);

    // No "updated daily": the strip does not know how fresh the board is.
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^368,000 open jobs\.$/);
    expect(screen.getByRole("link", { name: /Browse all jobs/ })).toHaveAttribute("href", "/jobs");
    const marquee = screen.getByRole("region", { name: "Newest jobs" });
    // The loop's second copy of the track is hidden from assistive tech.
    const cards = within(marquee).getAllByRole("article");
    expect(cards).toHaveLength(2);

    const first = cards[0];
    expect(within(first).getByRole("link", { name: "Frontend Engineer a" })).toHaveAttribute("href", "/jobs/greenhouse/a");
    expect(within(first).getByRole("link", { name: "Tailor CV" })).toHaveAttribute("href", "/jobs/greenhouse/a");
    const apply = within(first).getByRole("link", { name: "Apply" });
    expect(apply).toHaveAttribute("href", "https://jobs.example.com/apply");
    expect(apply).toHaveAttribute("target", "_blank");
    expect(apply).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(cards[1]).queryByRole("link", { name: "Apply" })).not.toBeInTheDocument();

    expect(screen.queryByText(/description that the strip leaves out/)).not.toBeInTheDocument();
    expect(screen.queryByText(/short description/i)).not.toBeInTheDocument();
  });

  it("keeps the heading and the link but leaves the marquee out with no jobs", () => {
    renderStrip([], null);

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Open jobs\.$/);
    expect(screen.getByRole("link", { name: /Browse all jobs/ })).toBeInTheDocument();
    expect(screen.queryByTestId("jobs-marquee")).not.toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pause" })).not.toBeInTheDocument();
  });

  it("renders the loop's hidden second copy without headings", () => {
    const { container } = renderStrip([item("a"), item("b")]);

    const marquee = screen.getByTestId("jobs-marquee");
    expect(marquee.querySelectorAll("h3")).toHaveLength(2);
    const copy = marquee.querySelector(".copy") as HTMLElement;
    expect(copy).toHaveAttribute("aria-hidden", "true");
    expect(copy.querySelectorAll("h1, h2, h3, h4, h5, h6")).toHaveLength(0);
    expect(within(copy).getByText("Frontend Engineer a")).toBeInTheDocument();
    expect(container.querySelectorAll("h3")).toHaveLength(2);
  });

  it("pauses and plays the marquee with a visible button", () => {
    renderStrip([item("a")]);

    const marquee = screen.getByRole("region", { name: "Newest jobs" });
    expect(marquee).toHaveAttribute("data-paused", "false");

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(marquee).toHaveAttribute("data-paused", "true");
    expect(screen.getByRole("button", { name: "Play" })).toHaveAttribute("aria-controls", marquee.id);

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(marquee).toHaveAttribute("data-paused", "false");
  });

  it("keeps its 70 second loop, the hidden copy inert and the edge mask", () => {
    const { container } = renderStrip([item("a")]);

    const track = container.querySelector(".track") as HTMLElement;
    expect(getComputedStyle(track).animation).toMatch(/ 70s linear infinite$/);
    expect(container.querySelector(".copy")).toHaveAttribute("inert");
    const marquee = screen.getByTestId("jobs-marquee");
    expect(marquee).toHaveAttribute("role", "region");
    expect(marquee.id).not.toBe("");
  });
});
