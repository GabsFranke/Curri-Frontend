"use client";

import React from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";

import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import MobileBottomNavigation from "@/components/dashboard/MobileBottomNavigation";
import DashboardMobileHeader from "@/components/dashboard/DashboardMobileHeader";
import DashboardChatPanel from "@/components/features/cv/ChatInterface";
import logger from "@/lib/logger";
import { bottomNavHeight } from "@/styles/theme";

const mobileHeaderHeight = 56;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  logger.info("DashboardLayout loaded");
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      {" "}
      {isMobile && <DashboardMobileHeader />}{" "}
      <Box
        sx={{ display: "flex", flexGrow: 1, width: "100%", overflow: "hidden" }}
      >
        {" "}
        {!isMobile && <DashboardSidebar />}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            p: 2,
            paddingTop: isMobile ? theme.spacing(1) : 2,
            paddingBottom: isMobile
              ? `${bottomNavHeight + theme.spacing(1)}px`
              : 2,

            height: isMobile
              ? `calc(100vh - ${mobileHeaderHeight}px - ${bottomNavHeight}px)`
              : "100vh",
            maxHeight: isMobile
              ? `calc(100vh - ${mobileHeaderHeight}px - ${bottomNavHeight}px)`
              : "100vh",
            overflowY: "auto",
            overflowX: "hidden",

            marginLeft: {
              xs: 0,
              sm: 0,
            },
            transition: theme.transitions.create(["margin-left"], {
              easing: theme.transitions.easing.sharp,
              duration: theme.transitions.duration.enteringScreen,
            }),
          }}
        >
          {children}
        </Box>
        <DashboardChatPanel />{" "}
      </Box>
      {isMobile && <MobileBottomNavigation />}{" "}
    </Box>
  );
}
