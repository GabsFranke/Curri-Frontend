"use client";

import React, { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import { useTheme } from "@mui/material/styles";
import { useRouter, usePathname } from "next/navigation";

import { dashboardViewConfigs } from "./dashboard.config";
const bottomNavHeight = 56;

const MobileBottomNavigation = () => {
  const theme = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [value, setValue] = useState(pathname);

  // Update active tab if the route changes (e.g., browser back/forward)
  useEffect(() => {
    setValue(pathname);
  }, [pathname]);

  const handleChange = (event: React.SyntheticEvent, newValue: string) => {
    setValue(newValue);
    router.push(newValue);
  };

  const mobileNavItems = dashboardViewConfigs
    .filter((item) => item.showOnMobileNav)
    .slice(0, 5);

  useEffect(() => {
    const isCurrentPathInMobileNav = mobileNavItems.some(
      (item) => item.path === pathname
    );
    if (isCurrentPathInMobileNav) {
      setValue(pathname);
    } else if (mobileNavItems.length > 0) {
      setValue(mobileNavItems[0].path);
    }
  }, [pathname, mobileNavItems, setValue]);

  if (mobileNavItems.length === 0) {
    return null; // Don't render if no items are configured for mobile
  }

  return (
    <Box
      sx={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: theme.zIndex.appBar, // Ensure it's above other content
        borderTop: `1px solid ${theme.palette.divider}`,
        bgcolor: "background.paper",
        height: `${bottomNavHeight}px`, // Use the constant
      }}
    >
      <BottomNavigation
        showLabels
        value={value}
        onChange={handleChange}
        sx={{ height: "100%" }}
      >
        {mobileNavItems.map((item) => (
          <BottomNavigationAction
            key={item.slug}
            label={item.navText}
            value={item.path}
            icon={<item.navIcon />}
            sx={{
              "& .MuiBottomNavigationAction-label": {
                fontSize: "0.70rem",
              },
              minWidth: "auto",
              padding: theme.spacing(0.5, 1),
            }}
          />
        ))}
      </BottomNavigation>
    </Box>
  );
};

export default MobileBottomNavigation;
