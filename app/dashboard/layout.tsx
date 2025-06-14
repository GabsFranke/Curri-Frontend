"use client";

import React from "react";
import Box from "@mui/material/Box";
import { useTheme, alpha } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import Drawer from "@mui/material/Drawer";
import Fab from "@mui/material/Fab";
import IconButton from "@mui/material/IconButton";
import ChatIcon from "@mui/icons-material/Chat";
import CloseIcon from "@mui/icons-material/Close";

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
  const isMobile = useMediaQuery(theme.breakpoints.down("md")); // General mobile, for main sidebar/header
  const isPhoneScreen = useMediaQuery(theme.breakpoints.down("sm")); // For chat panel: bottom drawer
  const isTabletScreen = useMediaQuery(theme.breakpoints.between("sm", "lg")); // For chat panel: right drawer

  const [isChatDrawerOpen, setIsChatDrawerOpen] = React.useState(false);
  const handleChatDrawerToggle = () => {
    setIsChatDrawerOpen(!isChatDrawerOpen);
  };
  const handleChatDrawerClose = () => {
    setIsChatDrawerOpen(false);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      {isMobile && <DashboardMobileHeader />}
      <Box
        sx={{ display: "flex", flexGrow: 1, width: "100%", overflow: "hidden" }}
      >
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
        {/* Static Chat Panel for Desktop */}
        {!isPhoneScreen && !isTabletScreen && <DashboardChatPanel />}
      </Box>
      {isMobile && <MobileBottomNavigation />}
      {/* FAB for Phone and Tablet - Hide if chat drawer is open */}
      {(isPhoneScreen || isTabletScreen) && !isChatDrawerOpen && (
        <Fab
          color="primary"
          aria-label="open chat"
          onClick={handleChatDrawerToggle}
          sx={{
            position: "fixed",
            bottom: isPhoneScreen
              ? `calc(${bottomNavHeight}px + ${theme.spacing(2)})`
              : theme.spacing(2),
            right: theme.spacing(2),
            zIndex: theme.zIndex.drawer + 1, // Above content, potentially below drawer if not handled by MUI
          }}
        >
          <ChatIcon />
        </Fab>
      )}
      {/* Drawer for Phone Screen */}
      {isPhoneScreen && (
        <Drawer
          anchor="bottom"
          open={isChatDrawerOpen}
          onClose={handleChatDrawerClose}
          ModalProps={{
            keepMounted: true, // Optional: for performance/state
          }}
          PaperProps={{
            sx: (theme) => ({
              height: "90vh",
              width: "100vw",
              boxSizing: "border-box",
              backgroundColor: alpha(theme.palette.background.paper, 0.85),
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
            }),
          }}
        >
          <Box
            sx={{
              p: 2,
              display: "flex",
              flexDirection: "column",
              height: "100%",
            }}
          >
            <IconButton
              aria-label="close chat"
              onClick={handleChatDrawerClose}
              sx={{ alignSelf: "flex-end", mb: 1 }}
            >
              <CloseIcon />
            </IconButton>
            <Box
              sx={{
                flexGrow: 1,
                width: "100%",
                height:
                  "calc(100% - 48px)" /* Adjust based on close button size */,
              }}
            >
              <DashboardChatPanel />
            </Box>
          </Box>
        </Drawer>
      )}
      {/* Drawer for Tablet Screen */}
      {isTabletScreen && !isPhoneScreen && (
        <Drawer
          anchor="right"
          open={isChatDrawerOpen}
          onClose={handleChatDrawerToggle} // Allow backdrop click to toggle
          variant="temporary"
          ModalProps={{
            keepMounted: true, // Optional
          }}
          PaperProps={{
            sx: (theme) => ({
              width: "320px",
              height: "100vh",
              boxSizing: "border-box",
              backgroundColor: alpha(theme.palette.background.paper, 0.85),
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
            }),
          }}
        >
          <Box sx={{ p: 1, display: "flex", justifyContent: "flex-end" }}>
            <IconButton aria-label="close chat" onClick={handleChatDrawerClose}>
              <CloseIcon />
            </IconButton>
          </Box>
          <Box
            sx={{
              flexGrow: 1,
              width: "100%",
              height: "calc(100% - 48px)" /* Adjust for close button */,
              p: 1,
              pt: 0,
            }}
          >
            <DashboardChatPanel />
          </Box>
        </Drawer>
      )}
    </Box>
  );
}
