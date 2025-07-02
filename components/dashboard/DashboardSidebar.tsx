"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Divider from "@mui/material/Divider";
import Link from "next/link";
import Typography from "@mui/material/Typography";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import Menu from "@mui/icons-material/Menu";

import ThemeToggleButton from "../common/ThemeToggleButton";
import UserProfileMenu from "../common/UserProfileMenu";
import { dashboardViewConfigs, DashboardViewConfig } from "./dashboard.config";
import { useUiStore } from "@/store/uiStore";
import { drawerFullWidth, drawerCompactWidth } from "@/styles/theme";

const DashboardSidebar = () => {
  const theme = useTheme();
  const isTablet = useMediaQuery(theme.breakpoints.only("md"));
  const isDesktop = useMediaQuery(theme.breakpoints.up("lg"));
  const pathname = usePathname();

  const sidebarCompact = useUiStore((state) => state.sidebarCompact);
  const setSidebarCompact = useUiStore((state) => state.setSidebarCompact);
  const toggleSidebarCompact = useUiStore(
    (state) => state.toggleSidebarCompact
  );

  useEffect(() => {
    if (isTablet) {
      setSidebarCompact(true);
    } else if (isDesktop) {
      setSidebarCompact(false);
    }
  }, [isTablet, isDesktop, setSidebarCompact]);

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
        key={item.navText}
        style={{ textDecoration: "none", color: "inherit" }}
      >
        <ListItem disablePadding sx={{ display: "block" }}>
          <ListItemButton
            selected={pathname === item.path}
            sx={{
              minHeight: 48,
              justifyContent: sidebarCompact ? "center" : "initial",
              px: 2.5,
              flexDirection: sidebarCompact ? "column" : "row",
              alignItems: "center",
              textAlign: sidebarCompact ? "center" : "left",
              "&.Mui-selected": {
                backgroundColor: "action.selected",
                "& .MuiListItemIcon-root, & .MuiListItemText-primary": {
                  color: "primary.main",
                  fontWeight: "bold",
                },
              },
              "&:hover": {
                backgroundColor: "action.hover",
              },
            }}
          >
            <ListItemIcon
              sx={{
                minWidth: 0,
                mr: sidebarCompact ? "auto" : 1.5,
                ml: sidebarCompact ? "auto" : 0,
                justifyContent: "center",
                mb: sidebarCompact ? 0.5 : 0,
              }}
            >
              <item.navIcon />
            </ListItemIcon>
            <ListItemText
              primary={item.navText}
              sx={{
                opacity: 1,
                fontSize: sidebarCompact ? "0.75rem" : "inherit",
              }}
              primaryTypographyProps={{
                fontSize: sidebarCompact ? "0.75rem" : "0.875rem",
                whiteSpace: "normal",
                lineHeight: sidebarCompact ? "1.2" : "inherit",
              }}
            />
          </ListItemButton>
        </ListItem>
      </Link>
    ));
  };

  const currentDrawerWidth = sidebarCompact
    ? drawerCompactWidth
    : drawerFullWidth;

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: currentDrawerWidth,
        flexShrink: 0,
        zIndex: theme.zIndex.drawer + 50,
        [`& .MuiDrawer-paper`]: {
          width: currentDrawerWidth,
          boxSizing: "border-box",
          height: "100vh",
          position: "sticky",
          top: 0,
          overflowY: "auto",
          overflowX: "hidden",
          display: "flex",
          flexDirection: "column",
          transition: theme.transitions.create("width", {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
          bgcolor: "background.paper",
        },
      }}
      aria-label="dashboard navigation"
    >
      {/* Sidebar Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          px: 1,
          height: "64px",
          minHeight: "64px",
        }}
      >
        <IconButton
          onClick={toggleSidebarCompact}
          sx={{
            display: { xs: "none", sm: "none", md: "inline-flex" },
            margin: sidebarCompact ? "auto" : undefined,
            mr: sidebarCompact ? undefined : 1,
          }}
        >
          {sidebarCompact ? <Menu /> : <MenuOpenIcon />}
        </IconButton>
        {!sidebarCompact && (
          <>
            <Typography
              variant="h6"
              component={Link}
              href="/"
              sx={{
                textDecoration: "none",
                color: "inherit",
                fontWeight: "bold",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                flexGrow: 1,
              }}
            >
              TalentCV
            </Typography>
            <ThemeToggleButton sx={{ ml: "auto" }} />
          </>
        )}
      </Box>
      <Divider />

      <Box sx={{ flexGrow: 1, overflowY: "auto", overflowX: "hidden" }}>
        <List>{renderNavItems(mainNavConfigs)}</List>
        {secondaryNavConfigs.length > 0 && <Divider />}
        <List>{renderNavItems(secondaryNavConfigs)}</List>
      </Box>

      {sidebarCompact && (
        <>
          <Box
            sx={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              py: 1,
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: "bold" }}>
              TCV
            </Typography>
            <ThemeToggleButton />
          </Box>
          <Divider />
        </>
      )}

      <Box
        sx={{
          borderTop: sidebarCompact
            ? undefined
            : `1px solid ${theme.palette.divider}`,
          p: 1,
          display: "flex",
          justifyContent: sidebarCompact ? "center" : "flex-start",
          alignItems: "center",
          minHeight: "64px",
        }}
      >
        <UserProfileMenu variant={sidebarCompact ? "compact" : "default"} />
      </Box>
    </Drawer>
  );
};

export default DashboardSidebar;
