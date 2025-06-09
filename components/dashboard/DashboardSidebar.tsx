"use client";

import React from "react";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Divider from "@mui/material/Divider";
import Link from "next/link";

// Placeholder Icons - Replace with appropriate MUI Icons
// import DashboardIcon from "@mui/icons-material/Dashboard"; // Icons will come from config
// import AccountCircleIcon from "@mui/icons-material/AccountCircle";
// import DescriptionIcon from "@mui/icons-material/Description";
// import StyleIcon from "@mui/icons-material/Style";
// import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
// import SettingsIcon from "@mui/icons-material/Settings";
import Typography from "@mui/material/Typography";
import ThemeToggleButton from "../common/ThemeToggleButton";
import UserProfileMenu from "../common/UserProfileMenu"; // Updated path
import { dashboardViewConfigs, DashboardViewConfig } from "./dashboard.config"; // Import the centralized config

const drawerWidth = 240; // Example width, can be adjusted

// NavItem interface is no longer needed, DashboardViewConfig serves this purpose

// Filter configs for main and secondary navigation
// For now, 'settings' is considered secondary, others are main.
// This logic can be refined if more complex grouping is needed in dashboard.config.ts.
const DashboardSidebar = () => {
  const mainNavConfigs = dashboardViewConfigs.filter(
    (item) => item.group !== "settings" && item.group !== "utility"
  );
  const secondaryNavConfigs = dashboardViewConfigs.filter(
    (item) => item.group === "settings" || item.group === "utility"
  );

  const renderNavItems = (items: DashboardViewConfig[]) => {
    return items.map((item) => (
      <Link
        href={item.path}
        passHref
        key={item.navText} // Use navText or slug as key
        style={{ textDecoration: "none", color: "inherit" }}
      >
        <ListItem disablePadding>
          <ListItemButton>
            <ListItemIcon>
              <item.navIcon /> {/* Use navIcon from config */}
            </ListItemIcon>
            <ListItemText primary={item.navText} />{" "}
            {/* Use navText from config */}
          </ListItemButton>
        </ListItem>
      </Link>
    ));
  };

  return (
    <Box
      component="nav"
      sx={{
        width: { sm: drawerWidth },
        flexShrink: { sm: 0 },
        bgcolor: "background.paper",
        height: "100vh",
        position: "sticky",
        top: 0,
        overflowY: "auto",
        display: "flex", // Added
        flexDirection: "column", // Added
      }}
      aria-label="dashboard navigation"
    >
      <Box
        sx={{
          p: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography
          variant="h6"
          component={Link}
          href="/"
          sx={{ textDecoration: "none", color: "inherit", fontWeight: "bold" }}
        >
          TalentCV
        </Typography>
        <ThemeToggleButton />
      </Box>
      <Divider />
      <Box sx={{ flexGrow: 1, overflowY: "auto" }}>
        {" "}
        {/* Added wrapper for scrolling nav lists */}
        <List>{renderNavItems(mainNavConfigs)}</List>
        {secondaryNavConfigs.length > 0 && <Divider />}{" "}
        {/* Show divider only if there are secondary items */}
        <List>{renderNavItems(secondaryNavConfigs)}</List>
      </Box>{" "}
      {/* End of scrolling nav lists wrapper */}
      <Box
        sx={{
          marginTop: "auto",
          borderTop: (theme) => `1px solid ${theme.palette.divider}`,
        }}
      >
        <UserProfileMenu />
      </Box>
    </Box>
  );
};

export default DashboardSidebar;
