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
import DashboardIcon from "@mui/icons-material/Dashboard";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import StyleIcon from "@mui/icons-material/Style";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh"; // For CV Generator
import SettingsIcon from "@mui/icons-material/Settings";
import Typography from "@mui/material/Typography";
import ThemeToggleButton from "../common/ThemeToggleButton";
import UserProfileMenu from "../common/UserProfileMenu"; // Updated path

const drawerWidth = 240; // Example width, can be adjusted

interface NavItem {
  text: string;
  icon: React.ElementType;
  path: string;
}

const mainNavItems: NavItem[] = [
  { text: "Overview", icon: DashboardIcon, path: "/dashboard" }, // Or /dashboard/overview
  { text: "My Profile", icon: AccountCircleIcon, path: "/dashboard/profile" },
  {
    text: "CV Generator",
    icon: AutoFixHighIcon,
    path: "/dashboard/cv-generator",
  },
  { text: "My CVs", icon: DescriptionIcon, path: "/dashboard/my-cvs" },
  { text: "CV Templates", icon: StyleIcon, path: "/dashboard/cv-templates" },
];

const secondaryNavItems: NavItem[] = [
  { text: "Settings", icon: SettingsIcon, path: "/dashboard/settings" },
];

const DashboardSidebar = () => {
  // Add state and handlers for collapsibility later
  // const [open, setOpen] = React.useState(true);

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
        <List>
          {mainNavItems.map((item) => (
            <Link
              href={item.path}
              passHref
              key={item.text}
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <ListItem disablePadding>
                <ListItemButton>
                  <ListItemIcon>
                    <item.icon />
                  </ListItemIcon>
                  <ListItemText primary={item.text} />
                </ListItemButton>
              </ListItem>
            </Link>
          ))}
        </List>
        <Divider />
        <List>
          {secondaryNavItems.map((item) => (
            <Link
              href={item.path}
              passHref
              key={item.text}
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <ListItem disablePadding>
                <ListItemButton>
                  <ListItemIcon>
                    <item.icon />
                  </ListItemIcon>
                  <ListItemText primary={item.text} />
                </ListItemButton>
              </ListItem>
            </Link>
          ))}
        </List>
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
