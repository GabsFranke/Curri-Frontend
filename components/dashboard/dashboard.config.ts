import React from "react";

import OverviewView from "@/components/dashboard/views/OverviewView";
import ProfileView from "@/components/dashboard/views/ProfileView";
import MyCVsView from "@/components/dashboard/views/MyCVsView";
import CVTemplatesView from "@/components/dashboard/views/CVTemplatesView";
import BillingView from "@/components/dashboard/views/BillingView";
import SettingsView from "@/components/dashboard/views/SettingsView";

import DashboardIcon from "@mui/icons-material/Dashboard";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import StyleIcon from "@mui/icons-material/Style";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import SettingsApplicationsIcon from "@mui/icons-material/SettingsApplications";
import ViewListIcon from "@mui/icons-material/ViewList";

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
    slug: "overview",
    component: OverviewView,
    navText: "Overview",
    navIcon: DashboardIcon,
    path: "/dashboard",
    group: "main",
    isDefault: true,
    showOnMobileNav: true,
  },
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
