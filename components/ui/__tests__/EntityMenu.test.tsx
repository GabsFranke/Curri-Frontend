import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    // The only Delete left is the confirm's own.
    expect(screen.getAllByRole("menuitem", { name: "Delete" })).toHaveLength(1);
    expect(within(screen.getByRole("group")).getByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("shows the confirm as a group named by its question, with Delete and Keep as menu items and focus on Keep", () => {
    renderUi(<EntityMenu entityName="CV" actions={[{ label: "Open", onClick: jest.fn() }]} onDelete={jest.fn()} />);

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    const group = within(screen.getByRole("menu")).getByRole("group", { name: "Delete this CV?" });
    expect(within(group).getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Delete", "Keep"]);
    expect(within(group).getByRole("menuitem", { name: "Keep" })).toHaveFocus();
  });

  it("moves through the actions and the confirm's items with the arrow keys", () => {
    renderUi(<EntityMenu entityName="CV" actions={[{ label: "Open", onClick: jest.fn() }]} onDelete={jest.fn()} />);

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    const press = (key: string) => fireEvent.keyDown(document.activeElement as HTMLElement, { key });
    const group = screen.getByRole("group", { name: "Delete this CV?" });

    press("ArrowUp");
    expect(within(group).getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    press("ArrowUp");
    expect(screen.getByRole("menuitem", { name: "Open" })).toHaveFocus();
    press("ArrowDown");
    expect(within(group).getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    press("End");
    expect(within(group).getByRole("menuitem", { name: "Keep" })).toHaveFocus();
    press("ArrowDown");
    expect(screen.getByRole("menuitem", { name: "Open" })).toHaveFocus();
  });

  it("deletes on the confirm's Delete", () => {
    const onDelete = jest.fn();
    renderUi(<EntityMenu entityName="CV" actions={[]} onDelete={onDelete} />);

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(within(screen.getByRole("group")).getByRole("menuitem", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("keeps the entity on Keep, keeps the confirm while the menu closes, and shows plain Delete when reopened", async () => {
    const onDelete = jest.fn();
    renderUi(<EntityMenu entityName="template" actions={[]} onDelete={onDelete} />);

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Keep" }));

    expect(onDelete).not.toHaveBeenCalled();
    // The menu is animating out: it still shows the confirm, not a flipped-back Delete.
    expect(screen.getByText("Delete this template?")).toBeInTheDocument();
    // The menu leaves the accessibility tree before its exit animation ends; wait until it is unmounted.
    await waitFor(() => expect(screen.queryByText("Delete this template?")).not.toBeInTheDocument());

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
