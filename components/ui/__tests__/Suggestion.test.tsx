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

  describe("inline", () => {
    it("keeps the old value, the new value and both buttons in one line, with no block around them", () => {
      const { container } = renderUi(
        <p>
          Location: <Suggestion variant="inline" before="Brooklyn, NY" after="New York, NY" reason="Suggested by Curri · Location" onAccept={jest.fn()} onUndo={jest.fn()} />
        </p>
      );

      const line = container.querySelector("p")!;
      expect(line.querySelector("del")).toHaveTextContent("Brooklyn, NY");
      expect(line.querySelector("ins")).toHaveTextContent("New York, NY");
      // Only inline elements (spans, del, ins, buttons), so it sits in the text of the line it is in.
      expect(line.querySelector("div")).toBeNull();
      expect(line.querySelector("del")!.parentElement).toBe(screen.getByRole("button", { name: "Accept" }).parentElement);
    });

    it("gives the reason to screen readers as the buttons' description, not as a visible line", () => {
      renderUi(<Suggestion variant="inline" before="a" after="b" reason="Suggested by Curri · Location" onAccept={jest.fn()} onUndo={jest.fn()} />);

      expect(screen.getByRole("button", { name: "Accept" })).toHaveAccessibleDescription("Suggested by Curri · Location");
      expect(screen.getByRole("button", { name: "Undo" })).toHaveAccessibleDescription("Suggested by Curri · Location");
    });

    it("calls onAccept and onUndo", () => {
      const onAccept = jest.fn();
      const onUndo = jest.fn();
      renderUi(<Suggestion variant="inline" before="a" after="b" onAccept={onAccept} onUndo={onUndo} />);

      fireEvent.click(screen.getByRole("button", { name: "Accept" }));
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));

      expect(onAccept).toHaveBeenCalledTimes(1);
      expect(onUndo).toHaveBeenCalledTimes(1);
    });

    it("shows no struck text when there was no old value, and no inserted text when the value is removed", () => {
      const { container, rerender } = renderUi(<Suggestion variant="inline" before={null} after="b" onAccept={jest.fn()} onUndo={jest.fn()} />);
      expect(container.querySelector("del")).toBeNull();
      expect(container.querySelector("ins")).toHaveTextContent("b");

      rerender(
        <ThemeProvider theme={createAppTheme()}>
          <Suggestion variant="inline" before="a" after={null} onAccept={jest.fn()} onUndo={jest.fn()} />
        </ThemeProvider>
      );
      expect(container.querySelector("ins")).toBeNull();
      expect(container.querySelector("del")).toHaveTextContent("a");
    });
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
