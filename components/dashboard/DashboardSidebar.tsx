"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import Link from "next/link";
import Typography from "@mui/material/Typography";
import Drawer from "@mui/material/Drawer";
import { useTheme } from "@mui/material/styles";
import Tooltip from "@mui/material/Tooltip";

import ThemeSelector from "../common/ThemeSelector";
import UserProfileMenu from "../common/UserProfileMenu";
import { dashboardViewConfigs, DashboardViewConfig } from "./dashboard.config";
import { drawerWidth } from "@/styles/theme";
import { stylePatterns } from "@/styles/themeUtils";
import { Divider } from "@mui/material";

const DashboardSidebar = () => {
  const theme = useTheme();
  const pathname = usePathname();

  const mainNavConfigs = dashboardViewConfigs.filter(
    (item) => item.group !== "settings" && item.group !== "utility"
  );
  const secondaryNavConfigs = dashboardViewConfigs.filter(
    (item) => item.group === "settings" || item.group === "utility"
  );

  const renderNavItems = (items: DashboardViewConfig[]) => {
    return items.map((item) => {
      // Check if current path matches the item path
      // For exact match or nested routes, but prevent /dashboard from matching /dashboard/my-cvs
      const isActive = 
        pathname === item.path || 
        (pathname.startsWith(`${item.path}/`) && item.path !== "/dashboard");
      return (
        <Tooltip
          key={item.navText}
          title={item.navText}
          placement="right"
          arrow
        >
          <Box
            component={Link}
            href={item.path}
            sx={{
              ...stylePatterns.compactNavItem(theme),
              ...(isActive && {
                backgroundColor: `${theme.palette.secondary.dark}15`,
                "&::before": {
                  content: '""',
                  position: "absolute",
                  left: 0,
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: 3,
                  height: "80%",
                  backgroundColor: theme.palette.primary.main,
                  borderRadius: "2px",
                },
              }),
              textDecoration: "none",
              color: "inherit",
            }}
          >
            <item.navIcon
              sx={{
                fontSize: "1.5rem",
                color: isActive
                  ? theme.palette.primary.main
                  : theme.palette.text.secondary,
              }}
            />
          </Box>
        </Tooltip>
      );
    });
  };

  return (
    <Drawer
      variant="permanent"
      className="dashboard-sidebar"
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        zIndex: theme.zIndex.drawer + 50,
        [`& .MuiDrawer-paper`]: {
          width: drawerWidth,
          boxSizing: "border-box",
          ...stylePatterns.compactSidebar(theme),
        },
      }}
      aria-label="compact dashboard navigation"
    >
      {/* Compact Sidebar Header */}
      <Box sx={stylePatterns.compactSidebarHeader(theme)}>
        <Typography
          variant="h6"
          component={Link}
          href="/"
          sx={{
            textDecoration: "none",
            color: "primary.main",
            fontWeight: "bold",
            fontSize: "1rem",
          }}
        >
          Curri
        </Typography>
      </Box>

      {/* Main Navigation */}
      <Box
        sx={{
          flexGrow: 1,
          alignItems: "center",
          display: "flex",
          flexDirection: "column",
          gap: 1,
        }}
      >
        <Box>{renderNavItems(mainNavConfigs)}</Box>

        {secondaryNavConfigs.length > 0 && (
          <>
            <Divider flexItem />
            <Box>{renderNavItems(secondaryNavConfigs)}</Box>
          </>
        )}
      </Box>

      {/* Theme Toggle and User Profile */}
      <Box
        sx={{
          p: 0.75,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 1,
          borderTop: `1px solid ${theme.palette.divider}`,
          flexShrink: 0,
          height: "auto",
        }}
      >
        <ThemeSelector sx={{ minWidth: 36, minHeight: 36 }} />
        <UserProfileMenu variant="compact" />
      </Box>
    </Drawer>
  );
};

export default DashboardSidebar;
