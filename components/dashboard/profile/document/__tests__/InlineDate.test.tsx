import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import InlineDate from "../InlineDate";

const renderDate = (props: Partial<React.ComponentProps<typeof InlineDate>> = {}) => {
  const onSave = jest.fn();
  const view = render(
    <ThemeProvider theme={createAppTheme()}>
      <InlineDate value="2023-08-01" display="Aug 2023" label="End Date" onSave={onSave} {...props} />
    </ThemeProvider>
  );
  return { onSave, ...view };
};

const open = () => {
  fireEvent.click(screen.getByRole("button", { name: "End Date: Aug 2023. Click to edit" }));
  return screen.getByLabelText("End Date");
};

describe("InlineDate", () => {
  it("saves a complete date on Enter", () => {
    const { onSave } = renderDate();

    const input = open();
    fireEvent.change(input, { target: { value: "2024-02-01" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onSave).toHaveBeenCalledWith("2024-02-01");
  });

  it("saves nothing when a part of the date is cleared and focus leaves", () => {
    const { onSave } = renderDate();

    const input = open();
    // A date input reads as empty while any part of it is cleared.
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "End Date: Aug 2023. Click to edit" })).toBeInTheDocument();
  });

  it("saves nothing on Escape", () => {
    const { onSave } = renderDate();

    const input = open();
    fireEvent.change(input, { target: { value: "2024-02-01" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onSave).not.toHaveBeenCalled();
  });

  it("empties an optional date with Clear, and offers no Clear otherwise", () => {
    const { onSave, unmount } = renderDate({ clearable: true });

    open();
    fireEvent.click(screen.getByRole("button", { name: "Clear End Date" }));
    expect(onSave).toHaveBeenCalledWith(null);
    unmount();

    renderDate();
    open();
    expect(screen.queryByRole("button", { name: "Clear End Date" })).not.toBeInTheDocument();
  });

  it("opens again with the date when its save fails", async () => {
    const { onSave } = renderDate();
    onSave.mockResolvedValue(false);

    const input = open();
    fireEvent.change(input, { target: { value: "2024-02-01" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await act(async () => {});

    expect(screen.getByLabelText("End Date")).toHaveValue("2024-02-01");
  });

  it("ends the edit without saving when it turns disabled", () => {
    const { onSave, rerender } = renderDate();

    fireEvent.change(open(), { target: { value: "2024-02-01" } });
    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <InlineDate value="2023-08-01" display="Aug 2023" label="End Date" onSave={onSave} disabled />
      </ThemeProvider>
    );

    expect(screen.queryByLabelText("End Date")).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });
});
