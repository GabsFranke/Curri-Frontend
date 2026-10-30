import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import AccountDeletion from "../AccountDeletion";

const deleteUserAccount = jest.fn();

jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ deleteUserAccount }),
}));

const renderDeletion = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <AccountDeletion />
    </ThemeProvider>
  );

describe("AccountDeletion", () => {
  it("confirms in place, with no dialog", () => {
    renderDeletion();

    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const confirm = screen.getByRole("group", { name: "Delete account" });
    expect(within(confirm).getByText("This action is permanent and cannot be undone!")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete my account" })).not.toBeInTheDocument();
  });

  it("deletes only once DELETE is typed", async () => {
    deleteUserAccount.mockResolvedValue(undefined);
    renderDeletion();
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    const remove = screen.getByRole("button", { name: "Delete account" });
    expect(remove).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value: "DELETE" } });
    expect(remove).toBeEnabled();
    fireEvent.click(remove);

    await waitFor(() => expect(deleteUserAccount).toHaveBeenCalledTimes(1));
  });

  it("closes the confirmation with Cancel", () => {
    renderDeletion();
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("group", { name: "Delete account" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete my account" })).toBeInTheDocument();
  });

  it("focuses the confirmation field, closes on Escape and puts focus back on the button", () => {
    renderDeletion();
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    const field = screen.getByLabelText(/to confirm/);
    expect(field).toHaveFocus();
    fireEvent.keyDown(field, { key: "Escape" });

    expect(screen.queryByRole("group", { name: "Delete account" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete my account" })).toHaveFocus();
  });
});
