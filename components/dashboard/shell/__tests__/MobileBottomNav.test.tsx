import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import MobileBottomNav from "../MobileBottomNav";

let mockPathname = "/dashboard/applications";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));
jest.mock("@/components/common/ThemeSelector", () => () => null);
jest.mock("@/components/common/UserProfileMenu", () => () => null);

const renderNav = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <MobileBottomNav />
    </ThemeProvider>
  );

describe("MobileBottomNav", () => {
  it("links Jobs, CVs, Applications and Profile", () => {
    renderNav();

    expect(
      screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["Jobs", "/dashboard/jobs-for-you"],
      ["CVs", "/dashboard/my-cvs"],
      ["Applications", "/dashboard/applications"],
      ["Profile", "/dashboard/profile"],
    ]);
  });

  it("marks the current section", () => {
    mockPathname = "/dashboard/my-cvs/cv-1";
    renderNav();

    expect(screen.getByRole("link", { name: "CVs" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
  });
});
