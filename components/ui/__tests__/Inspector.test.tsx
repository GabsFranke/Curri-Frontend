import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import Inspector, { InspectorGroup } from "../Inspector";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

const TABS = [
  { value: "job", label: "Job" },
  { value: "design", label: "Design" },
  { value: "outline", label: "Outline" },
];

describe("Inspector", () => {
  it("shows the tabs with the current one selected, and the body as its panel", () => {
    renderUi(
      <Inspector label="CV inspector" tabs={TABS} value="design" onChange={jest.fn()}>
        <p>Design controls</p>
      </Inspector>
    );

    expect(screen.getByRole("tablist", { name: "CV inspector" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Design" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Design" })).toHaveTextContent("Design controls");
  });

  it("reports the tab picked", () => {
    const onChange = jest.fn();
    renderUi(
      <Inspector label="CV inspector" tabs={TABS} value="job" onChange={onChange}>
        <p>Job</p>
      </Inspector>
    );

    fireEvent.click(screen.getByRole("tab", { name: "Outline" }));

    expect(onChange).toHaveBeenCalledWith("outline");
  });
});

describe("InspectorGroup", () => {
  it("shows its title and count, closed unless asked to open", () => {
    const { container } = renderUi(
      <>
        <InspectorGroup title="Typography" count={6}>
          <p>Fonts</p>
        </InspectorGroup>
        <InspectorGroup title="Template" defaultOpen>
          <p>Classic</p>
        </InspectorGroup>
      </>
    );

    const [typography, template] = Array.from(container.querySelectorAll("details"));
    expect(typography.querySelector("summary")).toHaveTextContent("Typography6");
    expect(typography).not.toHaveAttribute("open");
    expect(template).toHaveAttribute("open");
  });

  it("opens and closes from outside, and reports the user's toggle", () => {
    const onToggle = jest.fn();
    const view = renderUi(
      <InspectorGroup title="Colors" open={false} onToggle={onToggle}>
        <span>Accent</span>
      </InspectorGroup>
    );
    const details = screen.getByText("Colors").closest("details")!;
    expect(details).not.toHaveAttribute("open");

    view.rerender(
      <ThemeProvider theme={createAppTheme()}>
        <InspectorGroup title="Colors" open onToggle={onToggle}>
          <span>Accent</span>
        </InspectorGroup>
      </ThemeProvider>
    );
    expect(details).toHaveAttribute("open");

    details.open = false;
    fireEvent(details, new Event("toggle"));
    expect(onToggle).toHaveBeenLastCalledWith(false);
  });
});
