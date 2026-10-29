/**
 * The cost estimate card on the home page and /pricing: the total and its
 * line, the credit meter (covered and past the credit), the lines table, the
 * monthly plan callout and the model, from the card's own control or the page's.
 */

import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import CostEstimate, { type CostEstimateProps } from "../CostEstimate";

const theme = createAppTheme("dark");
const renderCard = (props: CostEstimateProps = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <CostEstimate {...props} />
    </ThemeProvider>
  );

/** The amount in the lines table's row named `label`. */
const line = (label: string) =>
  within(screen.getByRole("table")).getByRole("rowheader", { name: label }).nextElementSibling?.textContent;

/** The live region screen readers hear the estimate from. */
const live = () => document.querySelector('[aria-live="polite"]') as HTMLElement;

/** The width of one part of the credit meter, in percent. */
const part = (name: "used" | "left" | "over") =>
  parseFloat(getComputedStyle(screen.getByRole("meter").querySelector(`[data-part="${name}"]`) as HTMLElement).width);

describe("CostEstimate", () => {
  it("estimates 6 GLM CVs with the profile import, covered by the sign-up credit", () => {
    renderCard();

    expect(screen.getByRole("radio", { name: "GLM" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("$3.06")).toBeInTheDocument();
    expect(screen.getByText("6 CVs with GLM, covered by your $5 credit")).toBeInTheDocument();
    expect(line("Profile import")).toBe("$0.30");
    expect(line("6 CVs × $0.46")).toBe("$2.76");
    expect(line("Sign-up credit")).toBe("-$3.06");
    expect(line("Due")).toBe("$0.00");
    expect(line("Credit left")).toBe("$1.94");
    expect(screen.queryByTestId("cost-estimate-plan")).not.toBeInTheDocument();
  });

  it("fills the meter with the credit used and leaves the rest, with nothing over", () => {
    renderCard();

    const meter = screen.getByRole("meter", { name: "Sign-up credit used" });
    expect(meter).toHaveAttribute("aria-valuenow", "3.06");
    expect(meter).toHaveAttribute("aria-valuemax", "5");
    expect(meter).toHaveAttribute("aria-valuetext", "$3.06 of $5.00");
    // The meter spans the $5 credit: $3.06 used, $1.94 left.
    expect(part("used")).toBeCloseTo(61.2);
    expect(part("left")).toBeCloseTo(38.8);
    expect(part("over")).toBe(0);
    expect(screen.getByText("$1.94 left")).toBeInTheDocument();
    expect(screen.queryByText(/you'd pay/)).not.toBeInTheDocument();
  });

  it("switches to Claude Sonnet and shows what you'd pay past the credit, with the monthly plan", () => {
    renderCard();

    fireEvent.click(screen.getByRole("radio", { name: "Claude Sonnet" }));

    expect(screen.getByRole("radio", { name: "Claude Sonnet" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("$10.36")).toBeInTheDocument();
    expect(screen.getByText("6 CVs with Claude Sonnet, $5.36 past your $5 credit")).toBeInTheDocument();
    expect(line("6 CVs × $1.56")).toBe("$9.36");
    expect(line("Sign-up credit")).toBe("-$5.00");
    expect(line("Due")).toBe("$5.36");
    expect(line("Credit left")).toBe("$0.00");

    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuetext", "all $5.00, and you'd pay $5.36");
    // The meter now spans the whole $10.36: the $5 credit used, then $5.36 over.
    expect(part("used")).toBeCloseTo(48.26, 1);
    expect(part("left")).toBe(0);
    expect(part("over")).toBeCloseTo(51.74, 1);
    expect(screen.getByText("you'd pay $5.36")).toBeInTheDocument();

    const callout = screen.getByTestId("cost-estimate-plan");
    expect(callout).toHaveTextContent("Past your free credit. Monthly gives $11 in credits for $10, about 6 CVs with Claude Sonnet.");
    expect(within(callout).getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "/pricing");
  });

  it("moves the model with the arrow keys", () => {
    renderCard();

    fireEvent.keyDown(screen.getByRole("radio", { name: "GLM" }), { key: "ArrowRight" });

    expect(screen.getByRole("radio", { name: "Claude Sonnet" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Claude Sonnet" })).toHaveFocus();
  });

  it("hatches the part past the credit in the error colour, set off from the used credit by a gap", () => {
    renderCard();
    fireEvent.click(screen.getByRole("radio", { name: "Claude Sonnet" }));
    const over = getComputedStyle(screen.getByRole("meter").querySelector('[data-part="over"]') as HTMLElement);

    expect(over.backgroundImage).toContain(theme.palette.error.main);
    expect(over.backgroundImage).toContain(theme.palette.background.paper);
    expect(over.backgroundImage).not.toContain(theme.palette.warning.main);
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(theme.palette.background.paper.slice(at, at + 2), 16));
    expect(over.borderLeft).toBe(`2px solid rgb(${r}, ${g}, ${b})`);
    expect(over.boxSizing).toBe("border-box");
  });

  it("announces the estimate once the slider rests, not at every step", () => {
    jest.useFakeTimers();
    try {
      renderCard();
      const slider = screen.getByRole("slider", { name: "CVs this month" });
      expect(live()).toHaveTextContent("$3.06: 6 CVs with GLM, covered by your $5 credit");

      for (const value of ["5", "4", "3", "2"]) {
        fireEvent.change(slider, { target: { value } });
        act(() => {
          jest.advanceTimersByTime(200);
        });
      }
      expect(live()).toHaveTextContent("$3.06: 6 CVs with GLM, covered by your $5 credit");

      fireEvent.change(slider, { target: { value: "1" } });
      act(() => {
        jest.advanceTimersByTime(500);
      });
      expect(live()).toHaveTextContent("$0.76: 1 CV with GLM, covered by your $5 credit");
      // The visible total is not read twice.
      expect(screen.getByText("$0.76").closest("[aria-hidden]")).not.toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it("follows the CV slider and the import switch", () => {
    renderCard();

    fireEvent.change(screen.getByRole("slider", { name: "CVs this month" }), { target: { value: "1" } });
    expect(line("1 CV × $0.46")).toBe("$0.46");
    expect(screen.getByText("$0.76")).toBeInTheDocument();
    expect(screen.getByText("1 CV with GLM, covered by your $5 credit")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: "Include my first profile import" }));
    expect(screen.queryByRole("rowheader", { name: "Profile import" })).not.toBeInTheDocument();
    expect(line("Credit left")).toBe("$4.54");
  });

  it("goes past the credit with enough GLM CVs", () => {
    renderCard();

    fireEvent.change(screen.getByRole("slider", { name: "CVs this month" }), { target: { value: "30" } });

    expect(screen.getByText("$14.10")).toBeInTheDocument();
    expect(line("Due")).toBe("$9.10");
    expect(screen.getByTestId("cost-estimate-plan")).toHaveTextContent("about 23 CVs with GLM");
  });

  it("takes the page's model, without a control of its own, and links the callout where it is told", () => {
    const { rerender } = renderCard({ model: "claude", plansHref: "#plans", labelledBy: "outside" });

    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(line("6 CVs × $1.56")).toBe("$9.36");
    expect(screen.getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "#plans");
    expect(screen.getByRole("group")).toHaveAttribute("aria-labelledby", "outside");

    rerender(
      <ThemeProvider theme={theme}>
        <CostEstimate model="glm" plansHref="#plans" labelledBy="outside" />
      </ThemeProvider>
    );
    expect(line("6 CVs × $0.46")).toBe("$2.76");
  });

  it("cross-fades a number only once it changes", () => {
    renderCard();

    const total = () => screen.getByText(/^\$\d+\.\d\d$/, { selector: "p > span" });
    expect(total()).not.toHaveClass("in");

    fireEvent.click(screen.getByRole("radio", { name: "Claude Sonnet" }));

    expect(total()).toHaveTextContent("$10.36");
    expect(total()).toHaveClass("in");
  });

  it("cross-fades the CVs line's amount when the count changes its label", () => {
    renderCard();

    fireEvent.change(screen.getByRole("slider", { name: "CVs this month" }), { target: { value: "7" } });

    expect(within(screen.getByRole("table")).getByText("$3.22")).toHaveClass("in");
  });

  it("calls itself an estimate", () => {
    renderCard();

    expect(screen.getByRole("group", { name: "Estimate · first month" })).toBeInTheDocument();
    expect(screen.getByText(/^An estimate\./)).toBeInTheDocument();
  });
});
