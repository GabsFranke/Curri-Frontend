import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import EntityMenu from "../EntityMenu";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

const open = () => fireEvent.click(screen.getByRole("button", { name: "More actions" }));

describe("EntityMenu", () => {
  it("lists the actions, then Delete, and runs an action", async () => {
    const onOpen = jest.fn();
    renderUi(
      <EntityMenu
        entityName="CV"
        actions={[
          { label: "Open", onClick: onOpen },
          { label: "Duplicate", onClick: jest.fn() },
        ]}
        onDelete={jest.fn()}
      />
    );

    open();
    const items = screen.getAllByRole("menuitem").map((item) => item.textContent);
    expect(items).toEqual(["Open", "Duplicate", "Delete"]);

    fireEvent.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("turns Delete into an inline confirm inside the menu, with no dialog", () => {
    const onDelete = jest.fn();
    renderUi(<EntityMenu entityName="CV" actions={[]} onDelete={onDelete} />);

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    expect(screen.getByText("Delete this CV?")).toBeInTheDocument();
    expect(screen.getByRole("menu")).toContainElement(screen.getByText("Delete this CV?"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("deletes on the confirm's Delete", () => {
    const onDelete = jest.fn();
    renderUi(<EntityMenu entityName="CV" actions={[]} onDelete={onDelete} />);

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("keeps the entity on Keep, and shows plain Delete when reopened", async () => {
    const onDelete = jest.fn();
    renderUi(<EntityMenu entityName="template" actions={[]} onDelete={onDelete} />);

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));

    expect(onDelete).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

    open();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
    expect(screen.queryByText("Delete this template?")).not.toBeInTheDocument();
  });

  it("has no Delete without onDelete", () => {
    renderUi(<EntityMenu entityName="CV" actions={[{ label: "Open", onClick: jest.fn() }]} />);

    open();

    expect(screen.queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
  });
});
