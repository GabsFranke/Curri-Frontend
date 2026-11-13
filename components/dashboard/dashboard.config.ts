import React from "react";
import dynamic from "next/dynamic";

import ProfileView from "@/components/dashboard/views/ProfileView";
import CVTemplatesView from "@/components/dashboard/views/CVTemplatesView";

import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import StyleIcon from "@mui/icons-material/Style";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import SettingsApplicationsIcon from "@mui/icons-material/SettingsApplications";
import ViewListIcon from "@mui/icons-material/ViewList";
import WorkIcon from "@mui/icons-material/Work";
import SendIcon from "@mui/icons-material/Send";
import { APPLICATIONS_PATH } from "@/components/dashboard/cv-management/cvRoutes";

// The dashboard's [view] route never renders My CVs, Billing or Settings (each has its own page), so
// their code, the CV editor included, stays out of the route's bundle.
const MyCVsView = dynamic(() => import("@/components/dashboard/views/MyCVsView"), { ssr: false });
const BillingView = dynamic(() => import("@/components/dashboard/views/BillingView"), { ssr: false });
const SettingsView = dynamic(() => import("@/components/dashboard/views/SettingsView"), { ssr: false });

// Loaded on demand: the jobs view and its dialogs are only needed on its route.
const JobsForYouView = dynamic(
  () => import("@/components/dashboard/views/JobsForYouView"),
  { ssr: false }
);

// Loaded on demand, like the jobs view: only needed on its route.
const ApplicationsView = dynamic(
  () => import("@/components/dashboard/views/ApplicationsView"),
  { ssr: false }
);

export interface DashboardViewConfig {
  slug: string;
  component: React.ComponentType<Record<string, unknown>>;
  navText: string;
  navIcon: React.ComponentType<import("@mui/material/SvgIcon").SvgIconProps>;
  path: string;
  group: "main" | "settings" | "utility";
  isDefault?: boolean;
  showOnMobileNav?: boolean;
}

export const dashboardViewConfigs: DashboardViewConfig[] = [
  {
    slug: "profile",
    component: ProfileView,
    navText: "My Profile",
    navIcon: AccountCircleIcon,
    path: "/dashboard/profile",
    group: "main",
    showOnMobileNav: true,
  },
  {
    slug: "my-cvs",
    component: MyCVsView,
    navText: "My CVs",
    navIcon: ViewListIcon,
    path: "/dashboard/my-cvs",
    group: "main",
    showOnMobileNav: true,
  },
  {
    slug: "jobs-for-you",
    component: JobsForYouView,
    navText: "Jobs For You",
    navIcon: WorkIcon,
    path: "/dashboard/jobs-for-you",
    group: "main",
    showOnMobileNav: true,
  },
  {
    slug: "applications",
    component: ApplicationsView,
    navText: "Applications",
    navIcon: SendIcon,
    path: APPLICATIONS_PATH,
    group: "main",
    // Desktop sidebar only: the mobile bar stays as it is.
    showOnMobileNav: false,
  },
  {
    slug: "cv-templates",
    component: CVTemplatesView,
    navText: "CV Templates",
    navIcon: StyleIcon,
    path: "/dashboard/cv-templates",
    group: "main",
    showOnMobileNav: true,
  },
  {
    slug: "billing",
    component: BillingView,
    navText: "Billing",
    navIcon: AccountBalanceWalletIcon,
    path: "/dashboard/billing",
    group: "settings",
    showOnMobileNav: true,
  },
  {
    slug: "settings",
    component: SettingsView,
    navText: "Settings",
    navIcon: SettingsApplicationsIcon,
    path: "/dashboard/settings",
    group: "settings",
    showOnMobileNav: true,
  },
];

export const getDynamicViewComponents = (): {
  [key: string]: React.ComponentType;
} => {
  return dashboardViewConfigs
    .filter((view) => !view.isDefault)
    .reduce((acc, view) => {
      acc[view.slug] = view.component;
      return acc;
    }, {} as { [key: string]: React.ComponentType });
};
