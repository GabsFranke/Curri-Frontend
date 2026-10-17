"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import Drawer from "@mui/material/Drawer";
import Fab from "@mui/material/Fab";
import ChatIcon from "@mui/icons-material/Chat";
import CircularProgress from "@mui/material/CircularProgress";
import { useUser } from "@auth0/nextjs-auth0/client";

import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import MobileBottomNavigation from "@/components/dashboard/MobileBottomNavigation";
import DashboardMobileHeader from "@/components/dashboard/DashboardMobileHeader";
import ConsentModal from "@/components/auth/ConsentModal";
import { bottomNavHeight } from "@/styles/theme";
import { getColorWithOpacity } from "@/styles/themeUtils";
import PanelContainer from "@/components/dashboard/panels/PanelContainer";
import { useUiStore } from "@/store/uiStore";
import { useSwipeable } from "react-swipeable";
import { useApiClient } from "@/hooks/useApiClient";

// Lazy load chat component - saves ~600 KB on initial load
const ChatWindowManager = dynamic(
  () => import("@/components/dashboard/chat/ChatWindowManager"),
  {
    ssr: false,
    loading: () => (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
        }}
      >
        <CircularProgress size={24} />
      </Box>
    ),
  }
);

// Lazy load tutorial components - saves ~300 KB on initial load
const TutorialOrchestrator = dynamic(
  () => import("@/components/dashboard/tutorial/TutorialOrchestrator"),
  { ssr: false }
);

const TutorialDebugPanel = dynamic(
  () => import("@/components/dashboard/tutorial/TutorialDebugPanel"),
  { ssr: false }
);

/**
 * The dashboard renders in the browser only, as before the rest of the site
 * rendered on the server: nothing in the server HTML, the dashboard after
 * mount.
 */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  return <DashboardShell>{children}</DashboardShell>;
}

function DashboardShell({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md")); // General mobile, for main sidebar/header
  const isPhoneScreen = useMediaQuery(theme.breakpoints.down("sm")); // For chat panel: bottom drawer
  const isTabletScreen = useMediaQuery(theme.breakpoints.between("sm", "lg")); // For chat panel: right drawer

  const { user, isLoading } = useUser();
  const { getConsentStatus, acceptConsent } = useApiClient();
  const [showConsent, setShowConsent] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const { isChatDrawerOpen, setChatDrawerOpen } = useUiStore();
  const handleChatDrawerToggle = () => {
    setChatDrawerOpen(!isChatDrawerOpen);
  };
  const handleChatDrawerClose = () => {
    setChatDrawerOpen(false);
  };

  // Check if user has accepted consent
  useEffect(() => {
    async function checkConsent() {
      if (!user || isLoading || consentChecked) return;
      
      try {
        const response = await getConsentStatus();
        
        if (!response.hasAcceptedConsent) {
          setShowConsent(true);
        }
        setConsentChecked(true);
      } catch (error) {
        console.error('Error checking consent:', error);
      }
    }

    checkConsent();
  }, [user, isLoading, consentChecked, getConsentStatus]);

  const handleAcceptConsent = async () => {
    try {
      await acceptConsent();
      setShowConsent(false);
    } catch (error) {
      console.error('Error accepting consent:', error);
      throw error;
    }
  };

  // Initialize swipeable hook at the top level to avoid React hook rules violation
  const swipeHandlers = useSwipeable({
    onSwipedDown: handleChatDrawerClose,
    trackTouch: true,
    trackMouse: true,
    delta: 50,
  });

  return (
    <Box>
      {/* Consent Modal - GDPR Compliance */}
      <ConsentModal open={showConsent} onAccept={handleAcceptConsent} />

      {/* Tutorial Orchestrator - manages tutorial flow */}
      <TutorialOrchestrator />
      
      {/* Debug Panel - only in development */}
      <TutorialDebugPanel />

      {isMobile && <DashboardMobileHeader />}

      <Box
        sx={{ display: "flex", flexGrow: 1, width: "100%", overflow: "hidden" }}
      >
        {/* Sidebar */}
        <Box
          sx={{
            position: "relative",
            display: "flex",
            height: "100vh",
            maxWidth: "95vw",
          }}
        >
          {!isMobile && <DashboardSidebar />}
          <PanelContainer />
        </Box>

        {/* Main Content */}
        <Box
          component="main"
          className="main-content-area"
          sx={{
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            height: "100vh",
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
        {!isPhoneScreen && !isTabletScreen && (
          <Box className="chat-panel" sx={{ height: "100vh", width: "520px", flexShrink: 0 }}>
            <ChatWindowManager />
          </Box>
        )}
      </Box>

      {isMobile && <MobileBottomNavigation />}
      {/* FAB for Phone and Tablet - Hide if chat drawer is open */}
      {(isPhoneScreen || isTabletScreen) && !isChatDrawerOpen && (
        <Box
          sx={{
            position: "fixed",
            bottom: isPhoneScreen
              ? `calc(${bottomNavHeight}px + ${theme.spacing(2)})`
              : theme.spacing(2),
            right: theme.spacing(2),
            zIndex: theme.zIndex.drawer + 3,
          }}
        >
          <Fab
            color="primary"
            aria-label="open chat"
            onClick={handleChatDrawerToggle}
          >
            <ChatIcon />
          </Fab>
        </Box>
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
              width: "100vw",
              height: "100vh",
              position: "relative",
              boxSizing: "border-box",
              backgroundColor: getColorWithOpacity(
                theme,
                "background.paper",
                0.85
              ),
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
              borderRadius: "16px 16px 0 0",
            }),
          }}
        >
          <Box sx={{ position: "relative", height: "100%" }}>
            {/* Swipe handle area at the top */}
            <Box
              {...swipeHandlers}
              sx={{
                position: "absolute",
                top: 0,
                right: 0,
                left: 0,
                background: theme.palette.background.alternate,
                height: "20px", // Handle height
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                cursor: "grab",
                "&:active": {
                  cursor: "grabbing",
                },
              }}
            >
              {/* Visual indicator for swipe handle */}
              <Box
                sx={{
                  width: "40px",
                  height: "3px",
                  backgroundColor: "divider",
                  borderRadius: "2px",
                }}
              />
            </Box>
            {/* Chat content below the handle */}
            <Box sx={{ pt: "20px", height: "100%" }}>
              <ChatWindowManager />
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
              width: "520px",
              height: "100vh",
              boxSizing: "border-box",
              backgroundColor: getColorWithOpacity(
                theme,
                "background.paper",
                0.85
              ),
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
              borderLeft: `1px solid ${theme.palette.divider}`,
            }),
          }}
        >
          <ChatWindowManager />
        </Drawer>
      )}
    </Box>
  );
}
