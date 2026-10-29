import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import EntityCard from "../EntityCard";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("EntityCard", () => {
  it("shows the title, meta, tags and the action and menu slots", () => {
    renderUi(
      <EntityCard
        title="Frontend Developer"
        meta={<span>Finalized</span>}
        tags={["Mid level", "react"]}
        actions={<button type="button">Add to chat</button>}
        menu={<button type="button">More actions</button>}
      />
    );

    const card = screen.getByRole("article", { name: "Frontend Developer" });
    expect(within(card).getByRole("heading", { name: "Frontend Developer" })).toBeInTheDocument();
    expect(within(card).getByText("Finalized")).toBeInTheDocument();
    expect(within(card).getAllByRole("listitem").map((tag) => tag.textContent)).toEqual(["Mid level", "react"]);
    expect(within(card).getByRole("button", { name: "Add to chat" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "More actions" })).toBeInTheDocument();
  });

  it("opens from the thumbnail", () => {
    const onOpen = jest.fn();
    renderUi(<EntityCard title="Frontend Developer" thumbnail={<div>page</div>} onOpen={onOpen} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Frontend Developer" }));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("has no checkbox unless selection is on", () => {
    renderUi(<EntityCard title="Frontend Developer" />);

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("reports the selection checkbox", () => {
    const onSelectedChange = jest.fn();
    renderUi(<EntityCard title="Frontend Developer" selected={false} onSelectedChange={onSelectedChange} />);

    const checkbox = screen.getByRole("checkbox", { name: "Select Frontend Developer" });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(onSelectedChange).toHaveBeenLastCalledWith(true, false);

    // Shift on the click asks for a range.
    fireEvent.click(checkbox, { shiftKey: true });
    expect(onSelectedChange).toHaveBeenLastCalledWith(true, true);
  });

  it("hands the click to onOpen, with its modifier keys", () => {
    const onOpen = jest.fn();
    renderUi(<EntityCard title="Frontend Developer" thumbnail={<span />} onOpen={onOpen} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Frontend Developer" }), { metaKey: true });

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0][0].metaKey).toBe(true);
  });
});
