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
  it("draws the posting, its match and the requirements in two groups", () => {
    renderIn(<TailoringVisual />);

    expect(screen.getByRole("heading", { name: "Frontend Developer" })).toBeInTheDocument();
    expect(screen.getByText("Bloom Health Tech")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "78% Good match" })).toBeInTheDocument();
    const must = screen.getByRole("heading", { name: "Must-have" }).nextElementSibling as HTMLElement;
    expect(within(must).getAllByRole("listitem").map((row) => row.getAttribute("data-status"))).toEqual(["met", "met", "partial"]);
    const nice = screen.getByRole("heading", { name: "Nice-to-have" }).nextElementSibling as HTMLElement;
    expect(within(nice).getAllByRole("listitem").map((row) => row.getAttribute("data-status"))).toEqual(["met", "missing"]);
    expect(screen.getByText("3/5")).toBeInTheDocument();
  });
});

describe("ApplicationsVisual", () => {
  it("draws Applied, Interviewing and Offer with four cards and one late follow-up, inert", () => {
    const { container } = renderIn(<ApplicationsVisual />);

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
