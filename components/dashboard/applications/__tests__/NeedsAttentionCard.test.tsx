import React from "react";
import { fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Application } from "@/lib/api/applications";
import NeedsAttentionCard, { ROW_TEXT_MIN_WIDTH } from "../attention/NeedsAttentionCard";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const TODAY = "2026-10-20";

const makeApplication = (overrides: Partial<Application>): Application => ({
  id: "a",
  auth0_user_id: "u",
  cv_metadata_id: null,
  posting_id: null,
  company_name: "Company",
  job_title: null,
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

const STRIPE = makeApplication({
  id: "a1",
  company_name: "Stripe",
  job_title: "Frontend Engineer",
  status: "INTERVIEWING",
  stage: "INTERVIEWING",
  follow_up_date: "2026-10-18T00:00:00.000Z",
});
const LINEAR = makeApplication({
  id: "a2",
  company_name: "Linear",
  application_date: "2026-09-20T00:00:00.000Z",
  updated_at: "2026-09-20T09:00:00.000Z",
});
const VERCEL = makeApplication({ id: "a3", company_name: "Vercel", application_date: "2026-10-18T00:00:00.000Z" });

const renderCard = (applications: Application[], onUpdate = jest.fn().mockResolvedValue(undefined)) => {
  const handlers = { onUpdate, onMove: jest.fn(), onOpen: jest.fn(), onFocusLeave: jest.fn() };
  const view = render(<NeedsAttentionCard applications={applications} today={TODAY} {...handlers} />);
  const rerender = (next: Application[]) =>
    view.rerender(<NeedsAttentionCard applications={next} today={TODAY} {...handlers} />);
  return { ...handlers, rerender };
};

const renderCardWithUnmount = (applications: Application[]) => {
  const handlers = { onUpdate: jest.fn().mockResolvedValue(undefined), onMove: jest.fn(), onOpen: jest.fn(), onFocusLeave: jest.fn() };
  const view = render(<NeedsAttentionCard applications={applications} today={TODAY} {...handlers} />);
  return { ...handlers, unmount: view.unmount };
};

const title = () => screen.getByRole("heading", { name: "Needs attention" });

const itemOf = (company: string) => screen.getByText(company).closest("li") as HTMLElement;

beforeEach(() => {
  mockShowSnackbar.mockClear();
});

describe("NeedsAttentionCard", () => {
  it("stays when nothing needs attention, and says so", () => {
    renderCard([VERCEL]);

    const panel = screen.getByRole("region", { name: "Needs attention" });
    expect(panel).toHaveTextContent("Nothing needs you right now.");
    expect(within(panel).queryByRole("list")).not.toBeInTheDocument();
    expect(within(panel).queryByText("0")).not.toBeInTheDocument();
  });

  it("writes each row's company in bold, its job title muted and its flag under them with a calendar", () => {
    renderCard([STRIPE, LINEAR]);

    const late = itemOf("Stripe");
    expect(within(late).getByText("Stripe")).toHaveStyle({ fontWeight: 600 });
    expect(within(late).getByText("· Frontend Engineer")).toBeInTheDocument();
    const flag = within(late).getByText("Follow-up 2 days late");
    expect(flag.querySelector("svg")).toBeInTheDocument();
    expect(within(late).getByRole("button", { name: "Done" })).toBeInTheDocument();
    expect(within(late).getByRole("button", { name: "Open" })).toBeInTheDocument();
    expect(within(itemOf("Linear")).getByText(/^No reply in 30 days$/).querySelector("svg")).toBeInTheDocument();
  });

  it("keeps a long row's actions on its right, its text ending in an ellipsis, until the text would be under 120px", () => {
    const long = makeApplication({
      ...LINEAR,
      company_name: "Northwind Traders International Holdings",
      job_title: "Staff Software Engineer, Infrastructure Reliability",
    });
    renderCard([long]);

    const row = itemOf("Northwind Traders International Holdings");
    const name = within(row).getByText("Northwind Traders International Holdings").parentElement as HTMLElement;
    const flag = within(row).getByText(/^No reply in 30 days$/);
    for (const line of [name, flag]) {
      expect(line).toHaveStyle({ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
    }
    // The text gives way down to its least width; only then the actions take a line of their own.
    const text = name.parentElement as HTMLElement;
    expect(ROW_TEXT_MIN_WIDTH).toBe(120);
    expect(text).toHaveStyle({ flexGrow: "1", flexShrink: "1", flexBasis: `${ROW_TEXT_MIN_WIDTH}px`, minWidth: "0" });
    const actions = within(row).getByRole("button", { name: "Open" }).parentElement as HTMLElement;
    expect(text.nextElementSibling).toBe(actions);
    expect(within(actions).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Mark rejected",
      "Follow up in a week",
      "Open",
    ]);
  });

  it("lists each application that needs attention with its job title and why, the most urgent first", () => {
    renderCard([LINEAR, STRIPE, VERCEL]);

    const card = screen.getByRole("region", { name: "Needs attention" });
    expect(within(card).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      expect.stringContaining("Stripe · Frontend EngineerFollow-up 2 days late"),
      expect.stringContaining("LinearNo reply in 30 days"),
    ]);
    expect(card).toHaveTextContent("Needs attention2");
  });

  it("clears a follow-up when it is done, and opens the application", () => {
    const { onUpdate, onOpen } = renderCard([STRIPE]);

    fireEvent.click(within(itemOf("Stripe")).getByRole("button", { name: "Done" }));
    expect(onUpdate).toHaveBeenCalledWith("a1", { follow_up_date: null });

    const open = within(itemOf("Stripe")).getByRole("button", { name: "Open" });
    fireEvent.click(open);
    // Its Open button, where focus goes back when the drawer closes.
    expect(onOpen).toHaveBeenCalledWith("a1", open);
  });

  it("keeps focus on the card's title when an item it was acting on leaves", () => {
    const { rerender, onFocusLeave } = renderCard([STRIPE, LINEAR]);

    fireEvent.click(within(itemOf("Stripe")).getByRole("button", { name: "Done" }));
    expect(title()).toHaveFocus();
    rerender([{ ...STRIPE, follow_up_date: null }, LINEAR]);

    expect(screen.queryByText("Stripe")).not.toBeInTheDocument();
    expect(title()).toHaveFocus();
    expect(onFocusLeave).not.toHaveBeenCalled();
  });

  it("keeps focus on its title after its last item, and says nothing needs you now", () => {
    const { rerender, onFocusLeave } = renderCard([LINEAR]);

    fireEvent.click(within(itemOf("Linear")).getByRole("button", { name: "Mark rejected" }));
    expect(title()).toHaveFocus();
    rerender([{ ...LINEAR, status: "REJECTED" }]);

    expect(screen.getByRole("region", { name: "Needs attention" })).toHaveTextContent("Nothing needs you right now.");
    expect(title()).toHaveFocus();
    expect(onFocusLeave).not.toHaveBeenCalled();
  });

  it("hands focus on when the panel goes with focus in it", () => {
    const { onFocusLeave, unmount } = renderCardWithUnmount([LINEAR]);
    title().focus();

    unmount();

    expect(onFocusLeave).toHaveBeenCalledTimes(1);
  });

  it("leaves focus alone when the panel goes while focus is elsewhere", () => {
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    const { onFocusLeave, unmount } = renderCardWithUnmount([LINEAR]);
    outside.focus();

    unmount();

    expect(onFocusLeave).not.toHaveBeenCalled();
    expect(outside).toHaveFocus();
    outside.remove();
  });

  it("marks an application without a reply rejected, or sets its follow-up a week from today", () => {
    const { onUpdate, onMove } = renderCard([LINEAR]);
    const item = itemOf("Linear");
    expect(within(item).queryByRole("button", { name: "Done" })).not.toBeInTheDocument();

    fireEvent.click(within(item).getByRole("button", { name: "Mark rejected" }));
    expect(onMove).toHaveBeenCalledWith("a2", "REJECTED");

    fireEvent.click(within(item).getByRole("button", { name: "Follow up in a week" }));
    expect(onUpdate).toHaveBeenCalledWith("a2", { follow_up_date: "2026-10-27" });
  });

  it("says so when the follow-up could not be saved", async () => {
    renderCard([STRIPE], jest.fn().mockRejectedValue(new Error("500")));

    fireEvent.click(within(itemOf("Stripe")).getByRole("button", { name: "Done" }));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not clear the follow-up for Stripe. Please try again.", "error")
    );
    expect(within(itemOf("Stripe")).getByRole("button", { name: "Done" })).toBeEnabled();
  });

  it("shows five, then all of them on request", () => {
    const many = Array.from({ length: 7 }, (_, index) =>
      makeApplication({
        id: `m${index}`,
        company_name: `Company ${index}`,
        application_date: `2026-09-0${index + 1}`,
        updated_at: `2026-09-0${index + 1}T09:00:00.000Z`,
      })
    );
    renderCard(many);
    const card = screen.getByRole("region", { name: "Needs attention" });
    expect(within(card).getAllByRole("listitem")).toHaveLength(5);

    fireEvent.click(within(card).getByRole("button", { name: "Show all (7)" }));
    expect(within(card).getAllByRole("listitem")).toHaveLength(7);

    fireEvent.click(within(card).getByRole("button", { name: "Show fewer" }));
    expect(within(card).getAllByRole("listitem")).toHaveLength(5);
  });
});
