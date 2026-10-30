import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PricingSection from "../PricingSection";

const renderPricing = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <PricingSection />
    </ThemeProvider>
  );

describe("PricingSection", () => {
  it("lists the plans", () => {
    renderPricing();

    expect(screen.getByRole("region", { name: "Pay for the CVs you make." })).toBeInTheDocument();
    expect(screen.getByText("$5 credit when you sign up")).toBeInTheDocument();
    expect(screen.getByText("$11 in credits each month, cancel any time")).toBeInTheDocument();
    expect(screen.getByText("$10/mo")).toBeInTheDocument();
    // Top-ups are fixed amounts, not any amount.
    expect(screen.getByText("Top up $10 or $100; these credits never expire")).toBeInTheDocument();
    expect(screen.getByText("From $10")).toBeInTheDocument();
    expect(screen.queryByText(/any amount/i)).not.toBeInTheDocument();
  });

  it("estimates a first month beside them, with its own model control and a link to the plans", () => {
    renderPricing();

    const estimate = screen.getByRole("group", { name: "Estimate · first month" });
    expect(within(estimate).getByRole("radio", { name: "GLM" })).toHaveAttribute("aria-checked", "true");
    expect(within(estimate).getByText("6 CVs with GLM, covered by your $5 credit")).toBeInTheDocument();
  });
});
