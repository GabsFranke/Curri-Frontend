import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { Application } from "@/lib/api/applications";
import ApplicationsBoard from "../board/ApplicationsBoard";

const makeApplication = (overrides: Partial<Application> = {}): Application => ({
  id: "a1",
  auth0_user_id: "user-1",
  cv_metadata_id: null,
  posting_id: null,
  company_name: "Stripe",
  job_title: "Frontend Engineer",
  application_date: "2026-10-15T00:00:00.000Z",
  status: "APPLIED",
  stage: "APPLIED",
  notes: null,
  application_url: null,
  contact_person: null,
  follow_up_date: null,
  priority: null,
  source: null,
  created_at: "2026-10-15T09:00:00.000Z",
  updated_at: "2026-10-15T09:00:00.000Z",
  cv: null,
  ...overrides,
});

const APPLICATIONS = [
  makeApplication(),
  makeApplication({ id: "a2", company_name: "Linear", application_date: "2026-10-18T00:00:00.000Z" }),
  makeApplication({
    id: "a3",
    company_name: "Vercel",
    status: "INTERVIEWING",
    stage: "INTERVIEWING",
    cv_metadata_id: "cv-1",
    cv: { id: "cv-1", cv_name: "Frontend CV" },
  }),
  makeApplication({ id: "a4", company_name: "Figma", status: "REJECTED", stage: "INTERVIEWING" }),
];

const renderBoard = (applications = APPLICATIONS) => {
  const actions = { onMove: jest.fn(), onOpen: jest.fn(), onDelete: jest.fn() };
  render(<ApplicationsBoard applications={applications} {...actions} />);
  return actions;
};

const column = (name: RegExp) => screen.getByRole("region", { name }) as HTMLElement;
const titleOf = (company: string) => screen.getByRole("button", { name: company });

/** The keyboard sensor listens for moves from the next task on. */
const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

const press = (code: string, key = code) => fireEvent.keyDown(document.activeElement ?? document.body, { code, key });

beforeAll(() => {
  // jsdom does not scroll; the keyboard sensor scrolls the picked card into view.
  Element.prototype.scrollIntoView = jest.fn();
});

describe("ApplicationsBoard", () => {
  it("shows the four columns with their counts, cards newest first", () => {
    renderBoard();

    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Applied 2",
      "Interviewing 1",
      "Offer 0",
      "Closed 1",
    ]);
    const applied = within(column(/^Applied/)).getAllByRole("heading", { level: 3 });
    expect(applied.map((heading) => heading.textContent)).toEqual(["Linear", "Stripe"]);
    expect(within(column(/^Offer/)).getByText("No applications")).toBeInTheDocument();
  });

  it("shows the CV a card was sent with, and how a closed one ended", () => {
    renderBoard();

    expect(within(column(/^Interviewing/)).getByText("Frontend CV")).toBeInTheDocument();
    expect(within(column(/^Closed/)).getByText("Rejected after interviews")).toBeInTheDocument();
    expect(within(column(/^Applied/)).getAllByText(/^Applied Oct 15/)).toHaveLength(1);
  });

  it("opens an application from its card and from its menu", () => {
    const { onOpen } = renderBoard();

    fireEvent.click(titleOf("Stripe"));
    expect(onOpen).toHaveBeenLastCalledWith("a1");

    fireEvent.click(screen.getByRole("button", { name: "More for Linear" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(onOpen).toHaveBeenLastCalledWith("a2");
  });

  it("moves an application with Move to, offering every status but its own", () => {
    const { onMove } = renderBoard();

    fireEvent.click(screen.getByRole("button", { name: "More for Stripe" }));
    const menu = screen.getByRole("menu", { name: "Stripe" });
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Interviewing",
      "Offer",
      "Accepted",
      "Rejected",
      "Withdrawn",
      "Open",
      "Delete",
    ]);

    fireEvent.click(within(menu).getByRole("menuitem", { name: "Rejected" }));
    expect(onMove).toHaveBeenCalledWith("a1", "REJECTED");
  });

  it("asks the page to delete an application from its menu", () => {
    const { onDelete } = renderBoard();

    fireEvent.click(screen.getByRole("button", { name: "More for Figma" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: "a4" }));
  });

  it("shows Closed's three drop targets while a card is carried by keyboard, until Escape", async () => {
    const { onMove } = renderBoard();
    const closed = column(/^Closed/);
    expect(within(closed).queryByText("Accepted")).not.toBeInTheDocument();

    titleOf("Stripe").focus();
    press("Space", " ");
    await nextTask();

    for (const label of ["Accepted", "Rejected", "Withdrawn"]) {
      expect(within(closed).getByText(label)).toBeInTheDocument();
    }

    press("Escape");
    await nextTask();
    expect(within(closed).queryByText("Accepted")).not.toBeInTheDocument();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("moves a card by keyboard: arrows choose the column and Closed's target, Space or Enter drops it", async () => {
    const { onMove } = renderBoard();

    titleOf("Stripe").focus();
    press("Space", " ");
    await nextTask();
    press("ArrowRight");
    press("Space", " ");
    expect(onMove).toHaveBeenLastCalledWith("a1", "INTERVIEWING");

    titleOf("Linear").focus();
    press("Space", " ");
    await nextTask();
    for (let i = 0; i < 3; i++) press("ArrowRight");
    press("ArrowDown");
    press("ArrowDown");
    press("Enter");
    expect(onMove).toHaveBeenLastCalledWith("a2", "WITHDRAWN");
  });

  it("tells screen readers which application moves, what it is over and where it lands", async () => {
    renderBoard();
    const live = () => screen.getByRole("status");

    titleOf("Stripe").focus();
    expect(titleOf("Stripe")).toHaveAccessibleDescription(/press Space to pick it up/);
    press("Space", " ");
    await nextTask();
    expect(live()).toHaveTextContent("Picked up Stripe, in Applied.");

    press("ArrowRight");
    await nextTask();
    expect(live()).toHaveTextContent("Stripe is over Interviewing.");

    press("Space", " ");
    await nextTask();
    expect(live()).toHaveTextContent("Moved Stripe to Interviewing.");
  });

  it("keeps the arrow keys from scrolling the page while a card is carried, even with nowhere to go", async () => {
    renderBoard();

    titleOf("Stripe").focus();
    press("Space", " ");
    await nextTask();

    // Applied is the first column: Left and Up lead nowhere.
    expect(press("ArrowLeft")).toBe(false);
    expect(press("ArrowUp")).toBe(false);
    press("Escape");
  });

  it("does nothing when a card is dropped where it is", async () => {
    const { onMove } = renderBoard();

    titleOf("Figma").focus();
    press("Space", " ");
    await nextTask();
    press("Space", " ");
    expect(onMove).not.toHaveBeenCalled();
  });
});
