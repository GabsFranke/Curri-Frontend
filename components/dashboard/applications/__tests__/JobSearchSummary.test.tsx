import React from "react";
import { fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { ApplicationStage, ApplicationStatus } from "../../cv-management/types";
import JobSearchSummary, {
  SUMMARY_CHART_HEIGHT,
  SUMMARY_CHART_MIN_HEIGHT,
  SUMMARY_COLLAPSED_KEY,
  type JobSearchSummaryProps,
} from "../summary/JobSearchSummary";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

const many = (n: number, status: ApplicationStatus, stage: ApplicationStage = "APPLIED") =>
  Array.from({ length: n }, () => ({ status, stage }));

/** 24 applications: 8 got interviews, 3 of them offers. */
const APPLICATIONS = [
  ...many(12, "APPLIED"),
  ...many(3, "REJECTED", "APPLIED"),
  ...many(1, "WITHDRAWN", "APPLIED"),
  ...many(2, "INTERVIEWING", "INTERVIEWING"),
  ...many(3, "REJECTED", "INTERVIEWING"),
  ...many(1, "ACCEPTED", "OFFER"),
  ...many(2, "OFFER", "OFFER"),
];

const renderSummary = (props: Partial<JobSearchSummaryProps> = {}) => {
  const allProps: JobSearchSummaryProps = {
    applications: APPLICATIONS,
    selectedNodeId: null,
    onSelectNode: jest.fn(),
    ...props,
  };
  return { ...allProps, ...render(<JobSearchSummary {...allProps} />) };
};

const node = (name: RegExp | string) => screen.getByRole("button", { name });

beforeEach(() => {
  window.localStorage.clear();
  // jsdom lays nothing out: the chart's container is 800px wide.
  jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("JobSearchSummary", () => {
  it("titles the panel and says what is in it only while a filter narrows it", () => {
    const { rerender } = renderSummary();
    const panel = screen.getByRole("region", { name: "Job search summary" });

    expect(screen.getByRole("heading", { level: 2, name: "Job search summary" })).toBeInTheDocument();
    expect(panel).not.toHaveTextContent("Applications sent with");

    rerender(
      <JobSearchSummary
        applications={APPLICATIONS}
        selectedNodeId={null}
        onSelectNode={jest.fn()}
        caption="Applications sent with Main CV"
      />
    );
    expect(screen.getByText("Applications sent with Main CV")).toBeInTheDocument();
  });

  it("draws 8px bars, translucent links in their outcome's colour, and each count in mono after its label", () => {
    renderSummary();

    const offers = screen.getByTestId("flow-node-offers");
    expect(offers.querySelector(".flow-node-bar")).toHaveAttribute("width", "8");
    expect(screen.getByTestId("flow-link-offers")).toHaveAttribute("fill-opacity", "0.38");
    const [label, count] = Array.from(offers.querySelectorAll("tspan"));
    expect(label).toHaveTextContent("Offers");
    expect(count).toHaveTextContent("3");
    expect(count.getAttribute("font-family")).toBe(appTheme.tokens.font.mono);
  });

  it("strengthens the hovered path's links and fades the rest", () => {
    renderSummary();

    fireEvent.mouseEnter(screen.getByTestId("flow-link-interviews"));

    expect(screen.getByTestId("flow-link-interviews")).toHaveAttribute("fill-opacity", "0.62");
    expect(screen.getByTestId("flow-link-no-reply")).toHaveAttribute("fill-opacity", "0.1");
    fireEvent.mouseLeave(screen.getByTestId("flow-link-interviews"));
    expect(screen.getByTestId("flow-link-no-reply")).toHaveAttribute("fill-opacity", "0.38");
  });

  it("rings the selected node by fading its ring in", () => {
    renderSummary({ selectedNodeId: "offers" });

    expect(screen.getByTestId("flow-node-offers").querySelector(".flow-node-ring")).toHaveAttribute("stroke-opacity", "1");
    expect(screen.getByTestId("flow-node-interviews").querySelector(".flow-node-ring")).toHaveAttribute("stroke-opacity", "0");
  });

  it("labels each node with its outcome and count", () => {
    renderSummary();
    const chart = screen.getByRole("group", { name: "Job search summary" });

    for (const [label, count] of [
      ["Applications", "24"],
      ["No reply yet", "12"],
      ["Interviews", "8"],
      ["Interviewing", "2"],
      ["Offers", "3"],
      ["Accepted", "1"],
      ["Deciding", "2"],
    ]) {
      const text = within(chart).getByText(label).closest("text");
      expect(text).toHaveTextContent(`${label}${count}`);
    }
    // Rejected after applying and after interviews; nobody declined.
    expect(within(chart).getAllByText("Rejected")).toHaveLength(2);
    expect(within(chart).queryByText("Declined")).not.toBeInTheDocument();
  });

  it("names each node with its tooltip text: count, share of all, and share of its parent from the second split on", () => {
    renderSummary();

    expect(node("Applications: 24 applications")).toBeInTheDocument();
    expect(node("No reply yet: 12 applications, 50% of all")).toBeInTheDocument();
    expect(node("Rejected after interviews: 3 applications, 13% of all, 38% of interviews")).toBeInTheDocument();
    expect(node("Accepted: 1 application, 4% of all, 33% of offers")).toBeInTheDocument();
  });

  it("shows the same facts in a tooltip on hover", async () => {
    renderSummary();

    fireEvent.mouseOver(node(/^Offers:/));

    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("3 applications");
    expect(tooltip).toHaveTextContent("Offers");
    expect(tooltip).toHaveTextContent("13% of all · 38% of interviews");
  });

  it("selects a node as the board filter on click or Enter, and clears it on the selected node and on Applications", () => {
    const onSelectNode = jest.fn();
    const { rerender } = renderSummary({ onSelectNode });

    fireEvent.click(node(/^Interviews:/));
    expect(onSelectNode).toHaveBeenLastCalledWith("interviews");
    fireEvent.keyDown(node(/^Offers:/), { key: "Enter" });
    expect(onSelectNode).toHaveBeenLastCalledWith("offers");
    fireEvent.keyDown(node(/^Offers:/), { key: " " });
    expect(onSelectNode).toHaveBeenLastCalledWith("offers");

    rerender(
      <JobSearchSummary
        applications={APPLICATIONS}
        selectedNodeId="offers"
        onSelectNode={onSelectNode}
        caption="All your applications"
      />
    );
    expect(node(/^Offers:/)).toHaveAttribute("aria-pressed", "true");
    expect(node(/^Interviews:/)).toHaveAttribute("aria-pressed", "false");
    expect(node(/^Applications:/)).not.toHaveAttribute("aria-pressed");

    fireEvent.click(node(/^Offers:/));
    expect(onSelectNode).toHaveBeenLastCalledWith(null);
    fireEvent.click(node(/^Applications:/));
    expect(onSelectNode).toHaveBeenLastCalledWith(null);
  });

  it("dims what is off the selected node's path", () => {
    renderSummary({ selectedNodeId: "offers" });

    for (const id of ["applications", "interviews", "offers", "accepted", "deciding"]) {
      expect(screen.getByTestId(`flow-node-${id}`)).not.toHaveAttribute("data-dimmed");
    }
    for (const id of ["no-reply", "interviewing", "rejected-interview"]) {
      expect(screen.getByTestId(`flow-node-${id}`)).toHaveAttribute("data-dimmed", "true");
    }
  });

  it("switches to a table of the outcomes with their counts and shares, each under the one it came from", () => {
    renderSummary({ selectedNodeId: "interviews" });

    fireEvent.click(screen.getByRole("button", { name: "Table" }));

    expect(screen.queryByRole("group", { name: "Job search summary" })).not.toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Job search summary" });
    const rows = within(table).getAllByRole("row");
    expect(within(rows[0]).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Outcome",
      "Applications",
      "Share of all",
    ]);
    expect(rows.slice(1).map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent))).toEqual([
      ["Applications", "24", "100%"],
      ["No reply yet", "12", "50%"],
      ["Interviews", "8", "33%"],
      ["Interviewing", "2", "8%"],
      ["Offers", "3", "13%"],
      ["Accepted", "1", "4%"],
      ["Offer received, not decided", "2", "8%"],
      ["Rejected after interviews", "3", "13%"],
      ["Rejected after applying", "3", "13%"],
      ["Withdrawn after applying", "1", "4%"],
    ]);
    expect(rows[3]).toHaveClass("Mui-selected");

    fireEvent.click(screen.getByRole("button", { name: "Chart" }));
    expect(screen.getByRole("group", { name: "Job search summary" })).toBeInTheDocument();
  });

  it("shows the table on a card too narrow for the chart's labels, without the Chart and Table choice", () => {
    jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
    renderSummary();

    expect(screen.queryByRole("group", { name: "Job search summary" })).not.toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Job search summary" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chart" })).not.toBeInTheDocument();
  });

  it("is as tall as a small flow needs, and never shorter than its minimum", () => {
    const { rerender } = renderSummary({ applications: [...many(2, "APPLIED"), ...many(1, "INTERVIEWING", "INTERVIEWING")] });
    const chart = () => screen.getByRole("group", { name: "Job search summary" });

    expect(Number(chart().getAttribute("height"))).toBe(SUMMARY_CHART_MIN_HEIGHT);

    rerender(
      <JobSearchSummary applications={APPLICATIONS} selectedNodeId={null} onSelectNode={jest.fn()} caption="All" />
    );
    expect(Number(chart().getAttribute("height"))).toBe(SUMMARY_CHART_HEIGHT);
  });

  it("says there is nothing to chart without applications", () => {
    renderSummary({ applications: [], emptyMessage: "No applications match these filters." });

    expect(screen.getByText("No applications match these filters.")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Job search summary" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Table" })).not.toBeInTheDocument();
  });

  it("collapses to its header from a small button there, and stays collapsed for this viewer", () => {
    const { unmount } = renderSummary();
    const panel = screen.getByRole("region", { name: "Job search summary" });
    const collapse = within(panel).getByRole("button", { name: "Job search summary" });
    expect(collapse).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("heading", { level: 2 }).parentElement).toContainElement(collapse);
    expect(panel).not.toHaveStyle({ alignSelf: "start" });

    fireEvent.click(collapse);

    expect(collapse).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: "Job search summary" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Table" })).not.toBeInTheDocument();
    // As tall as its header, not as the row it shares with Needs attention.
    expect(panel).toHaveStyle({ alignSelf: "start" });
    expect(window.localStorage.getItem(SUMMARY_COLLAPSED_KEY)).toBe("1");

    unmount();
    renderSummary();
    expect(screen.getByRole("button", { name: "Job search summary" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: "Job search summary" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Job search summary" }));
    expect(screen.getByRole("group", { name: "Job search summary" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Table" })).toBeInTheDocument();
    expect(window.localStorage.getItem(SUMMARY_COLLAPSED_KEY)).toBe("0");
  });

  it("still collapses when storage is blocked", () => {
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    renderSummary();

    fireEvent.click(screen.getByRole("button", { name: "Job search summary" }));

    expect(screen.getByRole("button", { name: "Job search summary" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: "Job search summary" })).not.toBeInTheDocument();
  });
});
