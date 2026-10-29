import React, { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import InlineAdd from "../InlineAdd";

/** An add button that opens the field in its place, as the profile's lists do. */
function Adder({ onAdd, initialValue, disabled }: { onAdd: (text: string) => void; initialValue?: string; disabled?: boolean }) {
  const [adding, setAdding] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button type="button">Elsewhere</button>
      {adding ? (
        <InlineAdd
          label="New skill"
          initialValue={initialValue}
          returnFocusRef={addRef}
          disabled={disabled}
          onAdd={(text) => {
            setAdding(false);
            onAdd(text);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button type="button" ref={addRef} onClick={() => setAdding(true)}>
          Add a skill
        </button>
      )}
    </>
  );
}

const renderAdder = (props: Partial<React.ComponentProps<typeof Adder>> = {}) => {
  const onAdd = jest.fn();
  const view = render(
    <ThemeProvider theme={createAppTheme()}>
      <Adder onAdd={onAdd} {...props} />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Add a skill" }));
  return { onAdd, ...view };
};

describe("InlineAdd", () => {
  it("takes focus, adds the trimmed text on Enter and gives focus back to the add button", () => {
    const { onAdd } = renderAdder();

    const input = screen.getByRole("textbox", { name: "New skill" });
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: "  Go  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onAdd).toHaveBeenCalledWith("Go");
    expect(screen.getByRole("button", { name: "Add a skill" })).toHaveFocus();
  });

  it("goes away on Escape without adding, focus back on the add button", () => {
    const { onAdd } = renderAdder();

    const input = screen.getByRole("textbox", { name: "New skill" });
    fireEvent.change(input, { target: { value: "Go" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Add a skill" })).toHaveFocus();
  });

  it("adds when focus leaves with text, and leaves focus where it went", () => {
    const { onAdd } = renderAdder();

    const input = screen.getByRole("textbox", { name: "New skill" });
    fireEvent.change(input, { target: { value: "Go" } });
    screen.getByRole("button", { name: "Elsewhere" }).focus();
    fireEvent.blur(input);

    expect(onAdd).toHaveBeenCalledWith("Go");
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
  });

  it("goes away when focus leaves with nothing typed", () => {
    const { onAdd } = renderAdder();

    fireEvent.blur(screen.getByRole("textbox", { name: "New skill" }));

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("opens with a rejected text to fix", () => {
    renderAdder({ initialValue: "Kubernetes" });

    expect(screen.getByRole("textbox", { name: "New skill" })).toHaveValue("Kubernetes");
  });

  it("shows the typed text as not saved while disabled", () => {
    renderAdder({ initialValue: "Kubernetes", disabled: true });

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Not saved: Kubernetes")).toBeInTheDocument();
  });
});
