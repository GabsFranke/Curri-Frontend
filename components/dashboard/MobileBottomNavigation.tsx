"use client";

import React, { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { useTheme } from "@mui/material/styles";
import { useRouter, usePathname } from "next/navigation";

import { dashboardViewConfigs } from "./dashboard.config";
import { bottomNavHeight } from "@/styles/theme";
import { stylePatterns } from "@/styles/themeUtils";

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
        zIndex: theme.zIndex.appBar,
        height: `${bottomNavHeight}px`,
        ...stylePatterns.compactBottomNav(theme),
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-around",
          height: "100%",
        }}
      >
        {mobileNavItems.map((item) => {
          const isSelected = value === item.path;
          return (
            <Tooltip key={item.slug} title={item.navText} placement="top" arrow>
              <Box
                component="button"
                onClick={() => {
                  setValue(item.path);
                  router.push(item.path);
                }}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 48,
                  height: 48,
                  borderRadius: theme.spacing(0.5),
                  border: "none",
                  backgroundColor: isSelected
                    ? `${theme.palette.secondary.dark}15`
                    : "transparent",
                  cursor: "pointer",
                  position: "relative",
                  "&:active": {
                    backgroundColor: theme.palette.primary.light,
                    transform: "scale(0.95)",
                  },
                  // Active indicator bar
                  ...(isSelected && {
                    "&::after": {
                      content: '""',
                      position: "absolute",
                      bottom: 1,
                      width: "80%",
                      height: 3,
                      borderRadius: "2px",
                      backgroundColor: theme.palette.primary.main,
                    },
                  }),
                }}
              >
                <item.navIcon
                  sx={{
                    fontSize: "1.25rem",
                    color: isSelected
                      ? theme.palette.primary.main
                      : theme.palette.text.secondary,
                  }}
                />
              </Box>
            </Tooltip>
          );
        })}
      </Box>
    </Box>
  );
};

export default MobileBottomNavigation;
