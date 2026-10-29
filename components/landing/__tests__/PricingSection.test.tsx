import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PricingSection from "../PricingSection";

const renderPricing = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <PricingSection />
    </ThemeProvider>
  );

/** The amount printed on the receipt row named `label`. */
const amount = (label: string) => {
  const receipt = screen.getByTestId("pricing-receipt");
  const row = within(receipt).getByText(label).parentElement as HTMLElement;
  return row.lastElementChild?.textContent;
};

describe("PricingSection", () => {
  it("estimates 6 GLM CVs with the profile import inside the sign-up credit", () => {
    renderPricing();

    expect(screen.getByRole("radio", { name: "GLM" })).toHaveAttribute("aria-checked", "true");
    expect(amount("Profile import")).toBe("$0.30");
    expect(amount("6 CVs × $0.46")).toBe("$2.76");
    expect(amount("Subtotal")).toBe("$3.06");
    expect(amount("Sign-up credit")).toBe("-$3.06");
    expect(amount("Due")).toBe("$0.00");
    expect(amount("Credit left")).toBe("$1.94");
    expect(screen.queryByText(/Past your free credit/)).not.toBeInTheDocument();
  });

  it("switches to Claude Sonnet and shows the Monthly tip once past the credit", () => {
    renderPricing();

    fireEvent.click(screen.getByRole("radio", { name: "Claude Sonnet" }));

    expect(screen.getByRole("radio", { name: "Claude Sonnet" })).toHaveAttribute("aria-checked", "true");
    expect(amount("Subtotal")).toBe("$10.36");
    expect(amount("Due")).toBe("$5.36");
    expect(amount("Credit left")).toBe("$0.00");
    expect(screen.getByText(/Past your free credit/)).toHaveTextContent(
      "Past your free credit. Monthly gives $11 in credits for $10, about 6 CVs with Claude Sonnet."
    );
  });

  it("moves the model with the arrow keys", () => {
    renderPricing();

    fireEvent.keyDown(screen.getByRole("radio", { name: "GLM" }), { key: "ArrowRight" });

    expect(screen.getByRole("radio", { name: "Claude Sonnet" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Claude Sonnet" })).toHaveFocus();
  });

  it("follows the CV slider and the import checkbox", () => {
    renderPricing();

    fireEvent.change(screen.getByRole("slider", { name: /CVs this month/ }), { target: { value: "1" } });
    expect(amount("1 CV × $0.46")).toBe("$0.46");
    expect(amount("Subtotal")).toBe("$0.76");

    fireEvent.click(screen.getByRole("checkbox", { name: "Include my first profile import" }));
    expect(screen.queryByText("Profile import")).not.toBeInTheDocument();
    expect(amount("Subtotal")).toBe("$0.46");
    expect(amount("Credit left")).toBe("$4.54");
  });

  it("lists the plans", () => {
    renderPricing();

    expect(screen.getByText("$5 credit when you sign up")).toBeInTheDocument();
    expect(screen.getByText("$11 in credits each month, cancel any time")).toBeInTheDocument();
    expect(screen.getByText("$10/mo")).toBeInTheDocument();
    // Top-ups are fixed amounts, not any amount.
    expect(screen.getByText("Top up $10 or $100; these credits never expire")).toBeInTheDocument();
    expect(screen.getByText("From $10")).toBeInTheDocument();
    expect(screen.queryByText(/any amount/i)).not.toBeInTheDocument();
  });

  it("does not re-announce the whole receipt on every slider step", () => {
    renderPricing();

    expect(screen.getByTestId("pricing-receipt")).not.toHaveAttribute("aria-live");
  });
});
