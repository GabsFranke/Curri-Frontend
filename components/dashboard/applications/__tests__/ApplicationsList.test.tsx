import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Application } from "@/lib/api/applications";
import ApplicationsList, { type ApplicationsListProps } from "../list/ApplicationsList";
import { DEFAULT_LIST_SORT } from "../list/listSort";
import { useChatContextStore } from "@/store/chatContextStore";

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

const APPLICATIONS = [
  makeApplication({
    id: "a1",
    company_name: "Stripe",
    job_title: "Frontend Engineer",
    cv_metadata_id: "cv-1",
    cv: { id: "cv-1", cv_name: "Frontend CV" },
    follow_up_date: "2020-01-01T00:00:00.000Z",
    source: "LinkedIn",
  }),
  makeApplication({ id: "a2", company_name: "Linear", status: "INTERVIEWING", stage: "INTERVIEWING" }),
  makeApplication({ id: "a3", company_name: "Vercel", status: "REJECTED", stage: "INTERVIEWING", follow_up_date: "2020-01-01T00:00:00.000Z" }),
];

const appTheme = createAppTheme();

const renderList = (props: Partial<ApplicationsListProps> = {}) => {
  const handlers = {
    onSortChange: jest.fn(),
    onSelect: jest.fn(),
    onSelectAll: jest.fn(),
    onMove: jest.fn(),
    onOpen: jest.fn(),
  };
  render(
    <ThemeProvider theme={appTheme}>
      <ApplicationsList
        applications={APPLICATIONS}
        sort={DEFAULT_LIST_SORT}
        selectedIds={new Set()}
        {...handlers}
        {...props}
      />
    </ThemeProvider>
  );
  return handlers;
};

const rowOf = (company: string) => screen.getByRole("button", { name: company }).closest("tr") as HTMLElement;

describe("ApplicationsList", () => {
  it("shows one row per application with its company, job title, status, CV, date, follow-up and source", () => {
    renderList();

    const table = screen.getByRole("table", { name: "Applications" });
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    const stripe = rowOf("Stripe");
    expect(within(stripe).getByText("Frontend Engineer")).toBeInTheDocument();
    expect(within(stripe).getByRole("combobox", { name: "Status of Stripe, Frontend Engineer" })).toHaveTextContent("Applied");
    expect(within(stripe).getByText("Frontend CV")).toBeInTheDocument();
    expect(within(stripe).getByText(/^Oct 15/)).toBeInTheDocument();
    expect(within(stripe).getByText(/^Follow-up \d+ days late$/)).toBeInTheDocument();
    expect(within(stripe).getByText("LinkedIn")).toBeInTheDocument();
    expect(within(rowOf("Linear")).getByText("No CV")).toBeInTheDocument();
  });

  it("says how a closed one ended, and shows no follow-up for it", () => {
    renderList();

    const vercel = rowOf("Vercel");
    expect(within(vercel).getByText("Rejected after interviews")).toBeInTheDocument();
    expect(within(vercel).queryByText(/Follow/)).not.toBeInTheDocument();
  });

  it("opens an application from its company", () => {
    const { onOpen } = renderList();

    fireEvent.click(screen.getByRole("button", { name: "Linear" }));

    expect(onOpen).toHaveBeenCalledWith("a2");
  });

  it("adds a row's job to the chat as Role at Company, without opening it", () => {
    useChatContextStore.getState().reset();
    const { onOpen } = renderList();

    fireEvent.click(within(rowOf("Stripe")).getByRole("button", { name: "Add Frontend Engineer at Stripe to chat" }));

    expect(useChatContextStore.getState().activeContext).toMatchObject({
      type: "job",
      label: "Frontend Engineer at Stripe",
      data: { applicationId: "a1", companyName: "Stripe" },
    });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("moves an application from its status select", () => {
    const { onMove } = renderList();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Status of Linear" }));
    fireEvent.click(screen.getByRole("option", { name: "Offer received" }));

    expect(onMove).toHaveBeenCalledWith("a2", "OFFER");
  });

  it("marks the column it sorts by, and sorts by another on a header click", () => {
    const { onSortChange } = renderList();

    expect(screen.getByRole("columnheader", { name: /Applied/ })).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByRole("columnheader", { name: /Company/ })).not.toHaveAttribute("aria-sort");

    fireEvent.click(screen.getByRole("button", { name: "Company" }));
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "company", direction: "asc" });

    fireEvent.click(screen.getByRole("button", { name: /^Applied/ }));
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "applied", direction: "asc" });
  });

  it("selects a row, and a range with Shift", () => {
    const { onSelect } = renderList();

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Stripe, Frontend Engineer" }));
    expect(onSelect).toHaveBeenLastCalledWith("a1", 0, false);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Vercel" }), { shiftKey: true });
    expect(onSelect).toHaveBeenLastCalledWith("a3", 2, true);
  });

  it("shows the selected rows, and the header's checkbox selects every row or none", () => {
    const { onSelectAll } = renderList({ selectedIds: new Set(["a2"]) });

    expect(screen.getByRole("checkbox", { name: "Select Linear" })).toBeChecked();
    expect(rowOf("Linear")).toHaveClass("Mui-selected");
    const all = screen.getByRole("checkbox", { name: "Select every application shown" });
    expect(all).toHaveAttribute("data-indeterminate", "true");

    fireEvent.click(all);
    expect(onSelectAll).toHaveBeenLastCalledWith(true);
  });

  it("clears the selection from the header's checkbox when every row is selected", () => {
    const { onSelectAll } = renderList({ selectedIds: new Set(["a1", "a2", "a3"]) });

    const all = screen.getByRole("checkbox", { name: "Select every application shown" });
    expect(all).toBeChecked();
    fireEvent.click(all);

    expect(onSelectAll).toHaveBeenLastCalledWith(false);
  });

  it("says when no application matches", () => {
    renderList({ applications: [] });

    expect(screen.getByText("No applications match these filters.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select every application shown" })).toBeDisabled();
  });

  it("names a row's checkbox and status with its company and job title", () => {
    renderList();

    expect(screen.getByRole("checkbox", { name: "Select Stripe, Frontend Engineer" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Status of Stripe, Frontend Engineer" })).toBeInTheDocument();
    // Without a job title, the company alone.
    expect(screen.getByRole("checkbox", { name: "Select Linear" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Status of Linear" })).toBeInTheDocument();
  });

  it("rings a row's status in the primary colour when the keyboard brings focus to it", () => {
    renderList();
    const select = screen.getByRole("combobox", { name: "Status of Linear" });
    const field = select.closest(".MuiTextField-root") as HTMLElement;
    // Emotion inserts its rules into the style sheets (not as text).
    const rules = Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText));

    expect(
      rules.some((rule) =>
        Array.from(field.classList).some((name) =>
          rule.startsWith(`.${name} .MuiSelect-select:focus-visible {outline: 2px solid`)
        )
      )
    ).toBe(true);
  });

  it("lets a row's status wait while a bulk move includes the row", () => {
    renderList({ busyIds: new Set(["a1"]) });

    expect(screen.getByRole("combobox", { name: "Status of Stripe, Frontend Engineer" })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    expect(screen.getByRole("combobox", { name: "Status of Linear" })).not.toHaveAttribute("aria-disabled");
  });
});
