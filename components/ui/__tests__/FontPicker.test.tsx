import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import FontPicker from "../FontPicker";
import { AVAILABLE_FONTS } from "@/config/fonts";

const theme = createAppTheme();

function renderPicker(value: string) {
  const onChange = jest.fn();
  const view = render(
    <ThemeProvider theme={theme}>
      <FontPicker label="Body" value={value} onChange={onChange} />
    </ThemeProvider>
  );
  return { onChange, select: within(view.container).getByRole("combobox", { name: /^Body/ }) };
}

/** The fonts in the open list (group headings are options too, without a value). */
const fontOptions = () => within(screen.getByRole("listbox")).getAllByRole("option").filter((option) => option.hasAttribute("data-value"));

afterEach(() => document.getElementById("font-picker-faces")?.remove());

describe("FontPicker", () => {
  it("lists every font in its own face, web fonts then system fonts, and reports the one picked", () => {
    const { onChange, select } = renderPicker("'Lato', sans-serif");

    expect(select).toHaveTextContent("Lato");
    fireEvent.mouseDown(select);
    const listbox = screen.getByRole("listbox");
    expect(fontOptions()).toHaveLength(AVAILABLE_FONTS.length);
    const playfair = within(listbox).getByRole("option", { name: "Playfair Display" });
    expect(playfair).toHaveStyle({ fontFamily: "'Playfair Display', serif" });
    const headings = within(listbox).getAllByText(/^(Web|System) fonts$/).map((node) => node.textContent);
    expect(headings).toEqual(["Web fonts", "System fonts"]);

    fireEvent.click(playfair);
    expect(onChange).toHaveBeenCalledWith("'Playfair Display', serif");
  });

  it("knows a font by its first family, and writes nothing when it is picked again", () => {
    const { onChange, select } = renderPicker("\"Helvetica Neue\", Helvetica, Arial, sans-serif");

    expect(select).toHaveTextContent("Helvetica Neue");
    fireEvent.mouseDown(select);
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Helvetica Neue" }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows a font that is not on the list first, as the one in use", () => {
    const { select } = renderPicker("'Futura', sans-serif");

    expect(select).toHaveTextContent("Futura");
    fireEvent.mouseDown(select);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByText("In use")).toBeInTheDocument();
    expect(fontOptions()[0]).toHaveTextContent("Futura");
  });

  it("loads the web fonts' faces once", () => {
    renderPicker("'Lato', sans-serif");
    renderPicker("'Inter', sans-serif");

    const links = document.querySelectorAll("link#font-picker-faces");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toContain("family=Playfair+Display");
  });
});
