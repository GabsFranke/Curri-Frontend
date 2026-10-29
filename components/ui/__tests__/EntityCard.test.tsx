import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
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

  it("is a link from the thumbnail and the title when it has an address", () => {
    renderUi(<EntityCard title="Classic" thumbnail={<div>page</div>} href="/dashboard/cv-templates/tpl-1" />);

    expect(screen.getByRole("link", { name: "Open Classic" })).toHaveAttribute("href", "/dashboard/cv-templates/tpl-1");
    const title = within(screen.getByRole("heading", { name: "Classic" })).getByRole("link", { name: "Classic" });
    expect(title).toHaveAttribute("href", "/dashboard/cv-templates/tpl-1");
  });

  it("opens from the title too, with the click's modifier keys", () => {
    const onOpen = jest.fn();
    renderUi(<EntityCard title="Frontend Developer" thumbnail={<div>page</div>} onOpen={onOpen} />);

    const title = within(screen.getByRole("heading", { name: "Frontend Developer" })).getByRole("button", {
      name: "Frontend Developer",
    });
    fireEvent.click(title, { shiftKey: true });

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0][0].shiftKey).toBe(true);
  });

  it("rings the thumbnail in the primary colour when the keyboard focuses it", () => {
    const theme = createAppTheme();
    render(
      <ThemeProvider theme={theme}>
        <EntityCard title="Frontend Developer" thumbnail={<div>page</div>} onOpen={jest.fn()} />
      </ThemeProvider>
    );
    const thumbnail = screen.getByRole("button", { name: "Open Frontend Developer" });

    act(() => thumbnail.focus());

    expect(thumbnail).toHaveClass("Mui-focusVisible");
    // The rule its emotion class has for keyboard focus (jsdom does not expand the outline shorthand).
    const classes = Array.from(thumbnail.classList).filter((name) => name.startsWith("css-"));
    const ring = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
      .find((rule) => rule.selectorText.includes(".Mui-focusVisible") && classes.some((name) => rule.selectorText.includes(`.${name}`)));
    expect(ring?.style.outline).toBe("2px solid");
    expect(ring?.style.getPropertyValue("outline-color")).toBe(theme.palette.primary.main);
    expect(ring?.style.getPropertyValue("outline-offset")).toBe("-2px");
  });

  it("shows the whole title in a tooltip only when the clamp cuts it, never in a native one", async () => {
    renderUi(<EntityCard title="Senior Staff Platform Engineer for Payments Infrastructure" thumbnail={<div>page</div>} onOpen={jest.fn()} />);
    const heading = screen.getByRole("heading", { name: "Senior Staff Platform Engineer for Payments Infrastructure" });
    expect(heading).not.toHaveAttribute("title");

    // jsdom lays nothing out: the title fits until its clamped text reports more content than its two lines.
    fireEvent.mouseOver(heading);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(heading).not.toHaveAttribute("title");
    fireEvent.mouseLeave(heading);

    const clamped = heading.querySelector("span") as HTMLElement;
    Object.defineProperty(clamped, "scrollHeight", { configurable: true, value: 60 });
    Object.defineProperty(clamped, "clientHeight", { configurable: true, value: 36 });
    fireEvent.mouseOver(heading);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Senior Staff Platform Engineer for Payments Infrastructure");
  });

  it("shows tags up to maxTags, then +N whose tooltip lists the rest", async () => {
    renderUi(<EntityCard title="Frontend Developer" tags={["Senior", "Senior", "react", "remote", "urgent"]} maxTags={3} />);

    const tags = within(screen.getByRole("list", { name: "Tags" })).getAllByRole("listitem");
    expect(tags.map((tag) => tag.textContent)).toEqual(["Senior", "Senior", "react", "+2 more tags"]);
    fireEvent.mouseOver(tags[3]);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("remote, urgent");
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
