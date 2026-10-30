/**
 * The small display components: PageHeader, StatusDot and EmptyState.
 */

import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import EmptyState from "../EmptyState";
import PageHeader from "../PageHeader";
import StatusDot from "../StatusDot";

const theme = createAppTheme("dark");
const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe("PageHeader", () => {
  it("shows the title as the page heading, the description and the actions", () => {
    renderUi(<PageHeader title="CVs" description="Every CV you made." actions={<button type="button">New CV</button>} />);

    expect(screen.getByRole("heading", { level: 1, name: "CVs" })).toBeInTheDocument();
    expect(screen.getByText("Every CV you made.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New CV" })).toBeInTheDocument();
  });
});

describe("StatusDot", () => {
  it("shows the status name by default", () => {
    renderUi(<StatusDot status="Finalized" />);

    expect(screen.getByText("Finalized")).toBeInTheDocument();
  });

  it("takes another label", () => {
    renderUi(<StatusDot status="Interviewing" label="Interview on Nov 3" />);

    expect(screen.getByText("Interview on Nov 3")).toBeInTheDocument();
  });

  it("keeps an accessible name when shown without a label", () => {
    renderUi(<StatusDot status="Draft" label={null} />);

    expect(screen.getByRole("img", { name: "Draft" })).toBeInTheDocument();
  });

  it.each([
    ["Draft", theme.palette.warning.main],
    ["Finalized", theme.palette.success.main],
    ["Offer", theme.palette.primary.main],
  ] as const)("colours %s from the palette", (status, color) => {
    const { container } = renderUi(<StatusDot status={status} />);

    expect(container.querySelector(`[data-status="${status}"]`)).toHaveStyle({ backgroundColor: color });
  });
});

describe("EmptyState", () => {
  it("shows the title, the sentence and one action", () => {
    const onClick = jest.fn();
    renderUi(
      <EmptyState icon={<span />} title="No CVs yet" description="Paste a job posting to start." action={{ label: "New CV", onClick }} />
    );

    expect(screen.getByRole("heading", { name: "No CVs yet" })).toBeInTheDocument();
    expect(screen.getByText("Paste a job posting to start.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New CV" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("has no button without an action", () => {
    renderUi(<EmptyState icon={<span />} title="No CVs match" description="Try another search." />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
