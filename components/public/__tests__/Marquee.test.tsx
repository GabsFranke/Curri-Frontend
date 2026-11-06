import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { Marquee } from "..";

const renderMarquee = (paused = false, duration = 40) =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <Marquee id="row" label="Sample cards" paused={paused} duration={duration} testId="row-test">
        {(copy) => ["a", "b"].map((name) => <p key={name}>{copy ? `${name} copy` : name}</p>)}
      </Marquee>
    </ThemeProvider>
  );

describe("Marquee", () => {
  it("is a named region with its items drawn twice, the second copy hidden and inert", () => {
    const { container } = renderMarquee();

    const region = screen.getByRole("region", { name: "Sample cards" });
    expect(region).toHaveAttribute("id", "row");
    expect(within(region).getAllByText(/^[ab]$/)).toHaveLength(2);
    const copy = container.querySelector(".copy") as HTMLElement;
    expect(copy).toHaveAttribute("aria-hidden", "true");
    expect(copy).toHaveAttribute("inert");
    expect(within(copy).getByText("a copy")).toBeInTheDocument();
  });

  it("loops for the given seconds and reports whether it is paused", () => {
    const { container } = renderMarquee(true, 25);

    expect(getComputedStyle(container.querySelector(".track") as HTMLElement).animation).toMatch(/ 25s linear infinite$/);
    expect(screen.getByTestId("row-test")).toHaveAttribute("data-paused", "true");
  });
});
