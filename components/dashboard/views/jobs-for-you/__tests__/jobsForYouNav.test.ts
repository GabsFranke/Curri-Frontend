/**
 * dashboard.config entry for Jobs For You (issue #29, critic fix C15: the
 * mobile bar keeps `.slice(0, 5)`, as in MobileBottomNavigation).
 */

// Factories are hoisted above imports, so each one is inline.
jest.mock("@/components/dashboard/views/ProfileView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/MyCVsView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/CVTemplatesView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/BillingView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/SettingsView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/JobsForYouView", () => ({ __esModule: true, default: () => null }));

import WorkIcon from "@mui/icons-material/Work";
import {
  dashboardViewConfigs,
  getDynamicViewComponents,
} from "@/components/dashboard/dashboard.config";

describe("dashboard.config jobs-for-you entry", () => {
  const entry = dashboardViewConfigs.find((view) => view.slug === "jobs-for-you");

  it("registers the view in the main group with the work icon", () => {
    expect(entry).toEqual(
      expect.objectContaining({
        navText: "Jobs For You",
        path: "/dashboard/jobs-for-you",
        group: "main",
        showOnMobileNav: true,
        navIcon: WorkIcon,
      })
    );
    expect(getDynamicViewComponents()["jobs-for-you"]).toBe(entry?.component);
  });

  it("sits directly after My CVs", () => {
    const slugs = dashboardViewConfigs.map((view) => view.slug);
    expect(slugs.indexOf("jobs-for-you")).toBe(slugs.indexOf("my-cvs") + 1);
  });

  it("is within the first five mobile nav items", () => {
    const mobile = dashboardViewConfigs
      .filter((view) => view.showOnMobileNav)
      .slice(0, 5)
      .map((view) => view.slug);
    expect(mobile).toEqual(["profile", "my-cvs", "jobs-for-you", "cv-templates", "billing"]);
  });
});
