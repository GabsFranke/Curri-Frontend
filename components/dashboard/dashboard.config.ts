// frontend/components/dashboard/dashboard.config.ts
import React from "react";

// --- Import View Components ---
import OverviewView from "@/components/dashboard/views/OverviewView";
import ProfileView from "@/components/dashboard/views/ProfileView";
import CVGeneratorView from "@/components/dashboard/views/CVGeneratorView";
import MyCVsView from "@/components/dashboard/views/MyCVsView";
import CVTemplatesView from "@/components/dashboard/views/CVTemplatesView";
import SettingsView from "@/components/dashboard/views/SettingsView";

// --- Import Icons (Placeholders - replace with actual icons) ---
import DashboardIcon from "@mui/icons-material/Dashboard";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import DescriptionIcon from "@mui/icons-material/Description";
import StyleIcon from "@mui/icons-material/Style";
import SettingsApplicationsIcon from "@mui/icons-material/SettingsApplications"; // For Settings

export interface DashboardViewConfig {
  slug: string;
  component: React.ComponentType<Record<string, unknown>>;
  navText: string;
  navIcon: React.ComponentType<import("@mui/material/SvgIcon").SvgIconProps>;
  path: string;
  group: "main" | "settings" | "utility"; // Added group property
  isDefault?: boolean;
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
  },
  {
    slug: "profile",
    component: ProfileView,
    navText: "My Profile",
    navIcon: AccountCircleIcon,
    path: "/dashboard/profile",
    group: "main",
  },
  {
    slug: "cv-generator",
    component: CVGeneratorView,
    navText: "CV Generator",
    navIcon: AutoFixHighIcon,
    path: "/dashboard/cv-generator",
    group: "main",
  },
  {
    slug: "my-cvs",
    component: MyCVsView,
    navText: "My CVs",
    navIcon: DescriptionIcon,
    path: "/dashboard/my-cvs",
    group: "main",
  },
  {
    slug: "cv-templates",
    component: CVTemplatesView,
    navText: "CV Templates",
    navIcon: StyleIcon,
    path: "/dashboard/cv-templates",
    group: "main",
  },
  {
    slug: "settings",
    component: SettingsView,
    navText: "Settings",
    navIcon: SettingsApplicationsIcon,
    path: "/dashboard/settings",
    group: "settings",
  },
];

// Helper function for the dynamic page to get component map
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
