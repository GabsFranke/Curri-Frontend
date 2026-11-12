import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { BoardStats, FeedItem } from "@/types/jobs.types";
import ApplicationsVisual from "../ApplicationsVisual";
import CoachingVisual from "../CoachingVisual";
import JobsVisual from "../JobsVisual";
import TailoringVisual from "../TailoringVisual";

jest.mock("@/lib/markdown/MarkdownRenderer", () => ({
  __esModule: true,
  default: ({ content }: { content: string }) => <div data-testid="markdown">{content}</div>,
}));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ getAttachmentUrl: jest.fn() }) }));

const withTheme = (ui: React.ReactElement) => <ThemeProvider theme={createAppTheme("dark")}>{ui}</ThemeProvider>;
const renderIn = (ui: React.ReactElement) => render(withTheme(ui));

const item = (id: string): FeedItem =>
  ({
    postingId: `posting-${id}`,
    job: {
      id,
      source: "greenhouse",
      title: `Frontend Engineer ${id}`,
      company: `Company ${id}`,
      description: "A long description the stack leaves out.",
      url: "https://jobs.example.com/apply",
      location: "Remote",
      postedDate: "2026-10-27T00:00:00.000Z",
      descriptionComplete: false,
    },
    state: "new",
    isNew: true,
    isStale: false,
    match: null,
    scoreOutdated: false,
    outdatedReason: null,
    requirements: null,
  }) as unknown as FeedItem;

const stats: BoardStats = { jobs: 21509, companies: 1966, checkedAt: null, computedAt: "2026-11-01T00:00:00.000Z" };

describe("TailoringVisual", () => {
  it("draws the Job tab: the posting, its facts, the match and one requirements list", () => {
    const { container } = renderIn(<TailoringVisual />);

    const picture = screen.getByRole("img", { name: /The Job tab of a CV/ });
    expect(picture.querySelector("[inert]")).not.toBeNull();
    expect(screen.getByText("Bloom Health Tech · Remote")).toBeInTheDocument();
    expect(screen.getByText("Frontend Developer")).toBeInTheDocument();
    expect(screen.getByText("3d ago")).toBeInTheDocument();
    expect(screen.getByText("Remote")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "78% Good match" })).toBeInTheDocument();
    expect(screen.getByText("Requirements")).toBeInTheDocument();
    // One list in the tab's order (must-haves, experience, nice-to-haves); only the experience is partly met.
    const rows = Array.from(container.querySelectorAll("li[data-status]"));
    expect(rows.map((row) => row.getAttribute("data-status"))).toEqual(["met", "met", "met", "partial", "met", "missing"]);
    expect(rows.map((row) => row.textContent)).toEqual([
      "Met: React and TypeScript",
      "Met: Accessible interfaces (WCAG 2.1 AA)",
      "Met: CI/CD with GitHub Actions",
      "Partly met: 3+ years" + "you have 2 years",
      "Met: Docker",
      "Missing: GraphQL" + "Not found in your profile",
    ]);
    expect(screen.queryByText("Must-have")).not.toBeInTheDocument();
    expect(screen.queryByText("Nice-to-have")).not.toBeInTheDocument();
    expect(screen.getByText("Requirements you meet")).toBeInTheDocument();
    expect(screen.getByText("4/6")).toBeInTheDocument();
    expect(screen.getByText("Description")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View the full posting" })).toBeInTheDocument();
    ["Job", "Design", "Outline"].forEach((name) => expect(screen.getByRole("tab", { name })).toBeInTheDocument());
  });

  it("adds no heading to the page's outline", () => {
    renderIn(<TailoringVisual />);

    expect(screen.queryAllByRole("heading")).toHaveLength(0);
  });
});

describe("ApplicationsVisual", () => {
  const TODAY = "2026-11-11T10:30:00.000Z";

  it("draws Applied, Interviewing and Offer with four cards and one late follow-up, inert", () => {
    const { container } = renderIn(<ApplicationsVisual today={TODAY} />);

    const picture = screen.getByRole("img", { name: /applications board/ });
    expect(picture.querySelector("[inert]")).not.toBeNull();
    const columns = Array.from(container.querySelectorAll("[data-board-column]")).map((column) => column.getAttribute("data-board-column"));
    expect(columns).toEqual(["APPLIED", "INTERVIEWING", "OFFER"]);
    expect(container.querySelectorAll("article")).toHaveLength(4);
    expect(container.querySelector('[data-board-column="APPLIED"]')?.querySelectorAll("article")).toHaveLength(2);
    expect(container).toHaveTextContent("Follow-up 3 days late");
    // Once as the company, once in the name of the CV it was sent with.
    expect(container.textContent?.match(/Bloom Health Tech/g)).toHaveLength(2);
  });

  it("titles its columns without headings, so the page's outline holds only the band titles", () => {
    const { container } = renderIn(<ApplicationsVisual today={TODAY} />);

    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
    expect(container.querySelector('[data-board-column="APPLIED"] p')).toHaveTextContent("Applied");
  });

  it("counts every sample date from the day it is given, not from the clock", () => {
    jest.useFakeTimers().setSystemTime(new Date("2031-01-01T00:00:00.000Z"));
    try {
      const { container } = renderIn(<ApplicationsVisual today={TODAY} />);

      // Applied 2, 9, 14 and 27 days before 11 Nov 2026; the flagged follow-up is due 8 Nov.
      expect(container).toHaveTextContent("Applied Nov 9");
      expect(container).toHaveTextContent("Applied Nov 2");
      expect(container).toHaveTextContent("Applied Oct 28");
      expect(container).toHaveTextContent("Applied Oct 15");
    } finally {
      jest.useRealTimers();
    }
  });

  it("moves the dates with the day it is given", () => {
    const { container } = renderIn(<ApplicationsVisual today="2026-12-01" />);

    expect(container).toHaveTextContent("Applied Nov 29");
    expect(container).toHaveTextContent("Applied Nov 22");
  });
});

describe("CoachingVisual", () => {
  it("draws the conversation with the profile edit as the chat's own work line and result card", () => {
    renderIn(<CoachingVisual />);

    expect(screen.getByText("My Northside Clinic entry feels thin. What would make it stronger?")).toBeInTheDocument();
    expect(screen.getByText("A result would help. Did your tests ever catch a problem before release?")).toBeInTheDocument();
    expect(screen.getByText("The Jest suite caught a double-booking bug a week before launch.")).toBeInTheDocument();
    expect(
      screen.getByText(
        "I added it to your Northside Clinic entry: Wrote the Jest suite for the booking flow, which caught a double-booking bug a week before launch."
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/1 step/)).toBeInTheDocument();
    const card = screen.getByTestId("result-card");
    expect(card).toHaveTextContent("Your profile");
    expect(within(card).getByRole("link", { name: "Review" })).toHaveAttribute("href", expect.stringContaining("signup"));
  });
});

describe("JobsVisual", () => {
  it("draws three job cards with the board's size", () => {
    renderIn(<JobsVisual jobs={[item("a"), item("b"), item("c"), item("d")]} stats={stats} />);

    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Frontend Engineer a" })).toHaveAttribute("href", "/jobs/greenhouse/a");
    expect(screen.queryByText("Frontend Engineer d")).not.toBeInTheDocument();
    expect(screen.getByText("21,509 open jobs from 1,966 companies.")).toBeInTheDocument();
    expect(screen.queryByText(/long description/)).not.toBeInTheDocument();
  });

  it("leaves out the count without stats and everything without jobs", () => {
    const { container, rerender } = renderIn(<JobsVisual jobs={[item("a")]} stats={null} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.queryByText(/open jobs/)).not.toBeInTheDocument();

    rerender(withTheme(<JobsVisual jobs={[]} stats={stats} />));
    expect(container).toBeEmptyDOMElement();
  });
});
