/**
 * dashboard.config entry for the Applications page: desktop sidebar only,
 * right after Jobs For You, loaded with dynamic() like JobsForYouView.
 */

// Factories are hoisted above imports, so each one is inline.
jest.mock("@/components/dashboard/views/ProfileView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/MyCVsView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/CVTemplatesView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/BillingView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/SettingsView", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/dashboard/views/JobsForYouView", () => ({ __esModule: true, default: () => null }));

import SendIcon from "@mui/icons-material/Send";
import {
  dashboardViewConfigs,
  getDynamicViewComponents,
} from "@/components/dashboard/dashboard.config";
import { APPLICATIONS_PATH } from "@/components/dashboard/cv-management/cvRoutes";

describe("dashboard.config applications entry", () => {
  const entry = dashboardViewConfigs.find((view) => view.slug === "applications");

  it("registers the page in the main group with the send icon, off the mobile bar", () => {
    expect(entry).toEqual(
      expect.objectContaining({
        navText: "Applications",
        path: APPLICATIONS_PATH,
        group: "main",
        showOnMobileNav: false,
        navIcon: SendIcon,
      })
    );
    expect(APPLICATIONS_PATH).toBe("/dashboard/applications");
  });

  it("is served by the dynamic view page", () => {
    expect(getDynamicViewComponents()["applications"]).toBe(entry?.component);
  });

  it("sits directly after Jobs For You", () => {
    const slugs = dashboardViewConfigs.map((view) => view.slug);
    expect(slugs.indexOf("applications")).toBe(slugs.indexOf("jobs-for-you") + 1);
  });
});
