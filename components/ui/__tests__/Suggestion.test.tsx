import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import Suggestion from "../Suggestion";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

const BEFORE = "Worked on the patient portal's accessibility.";
const AFTER = "Raised the patient portal to WCAG 2.1 AA across 40 screens.";

describe("Suggestion", () => {
  it("shows the old text as deleted and the new text as inserted, with the reason", () => {
    const { container } = renderUi(
      <Suggestion before={BEFORE} after={AFTER} reason="Curri suggests leading with the result" onAccept={jest.fn()} onUndo={jest.fn()} />
    );

    expect(container.querySelector("del")).toHaveTextContent(BEFORE);
    expect(container.querySelector("ins")).toHaveTextContent(AFTER);
    expect(screen.getByText("Curri suggests leading with the result")).toBeInTheDocument();
  });

  it("tells screen readers which text is current and which is suggested", () => {
    const { container } = renderUi(<Suggestion before={BEFORE} after={AFTER} onAccept={jest.fn()} onUndo={jest.fn()} />);

    expect(container.querySelector("del")).toHaveTextContent(`Current text: ${BEFORE}`);
    expect(container.querySelector("ins")).toHaveTextContent(`Suggested: ${AFTER}`);
  });

  it("calls onAccept on Accept", () => {
    const onAccept = jest.fn();
    const onUndo = jest.fn();
    renderUi(<Suggestion before={BEFORE} after={AFTER} onAccept={onAccept} onUndo={onUndo} />);

    fireEvent.click(screen.getByRole("button", { name: "Accept" }));

    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onUndo).not.toHaveBeenCalled();
  });

  it("calls onUndo on Undo", () => {
    const onAccept = jest.fn();
    const onUndo = jest.fn();
    renderUi(<Suggestion before={BEFORE} after={AFTER} onAccept={onAccept} onUndo={onUndo} />);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onAccept).not.toHaveBeenCalled();
  });

  it("describes Accept and Undo by the reason, so each change's buttons can be told apart", () => {
    renderUi(<Suggestion before={BEFORE} after={AFTER} reason="Work Experience 1" onAccept={jest.fn()} onUndo={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Accept" })).toHaveAccessibleDescription("Work Experience 1");
    expect(screen.getByRole("button", { name: "Undo" })).toHaveAccessibleDescription("Work Experience 1");
  });

  it("disables Undo with the reason it gives", () => {
    const onUndo = jest.fn();
    renderUi(
      <Suggestion before={BEFORE} after={AFTER} onAccept={jest.fn()} onUndo={onUndo} undoDisabledReason="Wait until Curri finishes" />
    );

    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(screen.getByLabelText("Wait until Curri finishes")).toBeInTheDocument();
  });
});
