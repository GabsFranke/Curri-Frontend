import React from "react";
import { fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import EmptyState from "../EmptyState";
import JobCardGrid from "../JobCardGrid";
import SearchBar from "../SearchBar";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

describe("EmptyState", () => {
  it("renders the title, message and a CTA that calls onClick", () => {
    const onClick = jest.fn();
    render(
      <EmptyState
        title="No jobs found"
        message="Try a broader search."
        action={{ label: "Edit queries", onClick }}
      />
    );

    const status = screen.getByRole("status");
    expect(within(status).getByRole("heading", { name: "No jobs found" })).toBeInTheDocument();
    expect(screen.getByText("Try a broader search.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit queries" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders the CTA as a link when href is set", () => {
    render(<EmptyState title="Nothing here" action={{ label: "Browse jobs", href: "/jobs" }} />);
    expect(screen.getByRole("link", { name: "Browse jobs" })).toHaveAttribute("href", "/jobs");
  });

  it("omits the CTA when no action is given", () => {
    render(<EmptyState title="Nothing here" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("JobCardGrid", () => {
  it("wraps each child in a list item", () => {
    render(
      <JobCardGrid aria-label="Search results">
        <div>Job A</div>
        {null}
        <div>Job B</div>
      </JobCardGrid>
    );

    const list = screen.getByRole("list", { name: "Search results" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(list).not.toHaveAttribute("aria-busy");
  });

  it("shows skeleton cards while loading", () => {
    render(
      <JobCardGrid loading skeletonCount={4}>
        <div>Job A</div>
      </JobCardGrid>
    );

    const list = screen.getByRole("list", { name: "Jobs" });
    expect(list).toHaveAttribute("aria-busy", "true");
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByText("Job A")).not.toBeInTheDocument();
  });
});

describe("SearchBar", () => {
  it("submits the trimmed keyword to onSearch", () => {
    const onSearch = jest.fn();
    render(<SearchBar defaultValue="react" onSearch={onSearch} />);

    const input = screen.getByRole("searchbox", { name: "Search jobs" });
    expect(input).toHaveValue("react");

    fireEvent.change(input, { target: { value: "  data engineer  " } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(onSearch).toHaveBeenCalledWith("data engineer");
  });

  it("renders a native GET form with a q input when no onSearch is given", () => {
    render(<SearchBar variant="simple" action="/jobs" />);

    const form = screen.getByRole("search");
    expect(form).toHaveAttribute("action", "/jobs");
    expect(form).toHaveAttribute("method", "get");
    expect(screen.getByRole("searchbox", { name: "Search jobs" })).toHaveAttribute("name", "q");
  });

  it("shows the queries as read-only chips in multi mode", () => {
    render(<SearchBar variant="multi" queries={["react developer", "frontend engineer"]} />);

    const group = screen.getByRole("group", { name: "Searching for" });
    expect(within(group).getAllByRole("listitem")).toHaveLength(2);
    expect(within(group).getByText("react developer")).toBeInTheDocument();
    expect(within(group).queryByRole("button")).not.toBeInTheDocument();
    expect(within(group).queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("shows the empty text in multi mode without queries", () => {
    render(<SearchBar variant="multi" queries={[]} emptyText="Add a query to start" />);
    expect(screen.getByText("Add a query to start")).toBeInTheDocument();
  });
});
