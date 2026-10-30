import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import InlineEditable from "../InlineEditable";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

const startEditing = () => {
  fireEvent.click(screen.getByRole("button", { name: /CV name/ }));
  return screen.getByRole("textbox", { name: "CV name" });
};

describe("InlineEditable", () => {
  it("shows the text, and an input with the same text once clicked", () => {
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={jest.fn()} />);

    expect(screen.getByText("Frontend Developer")).toBeInTheDocument();
    const input = startEditing();
    expect(input).toHaveValue("Frontend Developer");
    expect(input).toHaveFocus();
  });

  it("saves the new text on Enter", () => {
    const onSave = jest.fn();
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={onSave} />);

    const input = startEditing();
    fireEvent.change(input, { target: { value: "Frontend Engineer" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith("Frontend Engineer");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("puts the old text back on Escape and saves nothing", () => {
    const onSave = jest.fn();
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={onSave} />);

    const input = startEditing();
    fireEvent.change(input, { target: { value: "Something else" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Frontend Developer")).toBeInTheDocument();
  });

  it("saves when focus leaves the field", () => {
    const onSave = jest.fn();
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={onSave} />);

    const input = startEditing();
    fireEvent.change(input, { target: { value: "UI Engineer" } });
    fireEvent.blur(input);

    expect(onSave).toHaveBeenCalledWith("UI Engineer");
  });

  it("saves nothing when the text did not change", () => {
    const onSave = jest.fn();
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={onSave} />);

    fireEvent.keyDown(startEditing(), { key: "Enter" });

    expect(onSave).not.toHaveBeenCalled();
  });

  it("starts editing from the keyboard with Enter", () => {
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={jest.fn()} />);

    fireEvent.keyDown(screen.getByRole("button", { name: /CV name/ }), { key: "Enter" });

    expect(screen.getByRole("textbox", { name: "CV name" })).toBeInTheDocument();
  });

  it("keeps Shift+Enter for a new line when multiline", () => {
    const onSave = jest.fn();
    renderUi(<InlineEditable label="CV name" value="Line one" onSave={onSave} multiline />);

    const input = startEditing();
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "CV name" })).toBeInTheDocument();
  });

  it("returns focus to the text after Enter and after Escape", () => {
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={jest.fn()} />);

    fireEvent.keyDown(startEditing(), { key: "Enter" });
    expect(screen.getByRole("button", { name: /CV name/ })).toHaveFocus();

    fireEvent.keyDown(startEditing(), { key: "Escape" });
    expect(screen.getByRole("button", { name: /CV name/ })).toHaveFocus();
  });

  it("leaves focus alone when the edit ends by clicking elsewhere", () => {
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={jest.fn()} />);

    fireEvent.blur(startEditing());

    expect(screen.getByRole("button", { name: /CV name/ })).not.toHaveFocus();
  });

  it("keeps Enter and Escape from reaching a dialog around it", () => {
    const onParentKeyDown = jest.fn();
    renderUi(
      <div onKeyDown={onParentKeyDown}>
        <InlineEditable label="CV name" value="Frontend Developer" onSave={jest.fn()} />
      </div>
    );

    fireEvent.keyDown(startEditing(), { key: "Escape" });
    fireEvent.keyDown(startEditing(), { key: "Enter" });

    expect(onParentKeyDown).not.toHaveBeenCalled();
  });

  it("ignores Enter while an IME is composing", () => {
    const onSave = jest.fn();
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={onSave} />);

    const input = startEditing();
    fireEvent.change(input, { target: { value: "Frontend 開発者" } });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "CV name" })).toBeInTheDocument();
  });

  it("shows the saved text until the value changes, with no flick back while the parent saves", () => {
    const { rerender } = renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={jest.fn()} />);

    const input = startEditing();
    fireEvent.change(input, { target: { value: "Frontend Engineer" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("Frontend Engineer")).toBeInTheDocument();

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <InlineEditable label="CV name" value="Lead Engineer" onSave={jest.fn()} />
      </ThemeProvider>
    );
    expect(screen.getByText("Lead Engineer")).toBeInTheDocument();
  });

  it("keeps one line's height when empty, so it can still be clicked", () => {
    renderUi(<InlineEditable label="CV name" value="" onSave={jest.fn()} />);

    expect(screen.getByRole("button", { name: "CV name: empty. Click to edit" })).toHaveStyle({ minHeight: "1lh" });
  });

  it("does not edit when disabled", () => {
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={jest.fn()} disabled />);

    fireEvent.click(screen.getByRole("button", { name: /CV name/ }));

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("opens again with the text when the save it started fails", async () => {
    let finish: (ok: boolean) => void = () => {};
    const onSave = jest.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={onSave} />);

    const input = startEditing();
    fireEvent.change(input, { target: { value: "Rejected name" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await act(async () => finish(false));

    expect(screen.getByRole("textbox", { name: "CV name" })).toHaveValue("Rejected name");
  });

  it("stays closed with the new text when the save succeeds", async () => {
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={() => Promise.resolve(true)} />);

    const input = startEditing();
    fireEvent.change(input, { target: { value: "Frontend Engineer" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await act(async () => {});

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Frontend Engineer")).toBeInTheDocument();
  });

  it("ends an edit without saving when it turns disabled, and keeps the typed text shown", () => {
    const onSave = jest.fn();
    const { rerender } = renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={onSave} />);

    fireEvent.change(startEditing(), { target: { value: "Typed meanwhile" } });
    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <InlineEditable label="CV name" value="Frontend Developer" onSave={onSave} disabled />
      </ThemeProvider>
    );

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Not saved: Typed meanwhile")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("calls onCancel on Escape", () => {
    const onCancel = jest.fn();
    renderUi(<InlineEditable label="CV name" value="" onSave={jest.fn()} onCancel={onCancel} />);

    fireEvent.keyDown(startEditing(), { key: "Escape" });

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("limits the input to maxLength", () => {
    renderUi(<InlineEditable label="CV name" value="Frontend Developer" onSave={jest.fn()} maxLength={80} />);

    expect(startEditing()).toHaveAttribute("maxLength", "80");
  });
});
