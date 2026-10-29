"use client";

import React, { useEffect, useLayoutEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useUser } from "@auth0/nextjs-auth0/client";

import ConsentModal from "@/components/auth/ConsentModal";
import { bottomNavHeight } from "@/styles/theme";
import PanelContainer from "@/components/dashboard/panels/PanelContainer";
import DashboardNav from "@/components/dashboard/shell/DashboardNav";
import DashboardTopBar from "@/components/dashboard/shell/DashboardTopBar";
import MobileBottomNav from "@/components/dashboard/shell/MobileBottomNav";
import ChatPanel from "@/components/dashboard/shell/ChatPanel";
import { getShellRoute } from "@/components/dashboard/shell/shellRoutes";
import { useUiStore } from "@/store/uiStore";
import { useApiClient } from "@/hooks/useApiClient";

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

/** Below this width the nav shows icons only. */
const NAV_COLLAPSE_WIDTH = 1100;

/**
 * The app shell: the nav, the main column (top bar and view) and the chat
 * panel. On phones: a compact top bar, a bottom nav and the chat as a
 * full-screen sheet.
 */
function DashboardShell({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const isNarrow = useMediaQuery(theme.breakpoints.down(NAV_COLLAPSE_WIDTH));
  const route = getShellRoute(usePathname() ?? "");

  const { user, isLoading } = useUser();
  const { getConsentStatus, acceptConsent } = useApiClient();
  const [showConsent, setShowConsent] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const isChatOpen = useUiStore((state) => state.isChatDrawerOpen);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const setChatRoute = useUiStore((state) => state.setChatRoute);

  // The chat opens by default in workspaces (not on phones, where it covers
  // the page) and stays closed on lists, unless the user chose otherwise here.
  // A layout effect, so the panel never shows the previous route's state for a frame.
  useLayoutEffect(() => {
    setChatRoute(route.key, route.isWorkspace && !isMobile);
  }, [route.key, route.isWorkspace, isMobile, setChatRoute]);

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

  return (
    <Box>
      {/* Consent Modal - GDPR Compliance */}
      <ConsentModal open={showConsent} onAccept={handleAcceptConsent} />

      {/* Tutorial Orchestrator - manages tutorial flow */}
      <TutorialOrchestrator />
      
      {/* Debug Panel - only in development */}
      <TutorialDebugPanel />

      <Box sx={{ display: "flex", width: "100%", height: "100dvh", overflow: "hidden" }}>
        {/* Nav, with the side panels opening next to it */}
        <Box sx={{ position: "relative", display: "flex", height: "100%", maxWidth: "95vw" }}>
          {!isMobile && <DashboardNav collapsed={route.isWorkspace || isNarrow} />}
          <PanelContainer />
        </Box>

        <Box
          component="main"
          className="main-content-area"
          sx={{
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            minWidth: 0,
            height: "100%",
            pb: isMobile ? `${bottomNavHeight}px` : 0,
          }}
        >
          <DashboardTopBar compact={isMobile} />
          <Box sx={{ flex: 1, minHeight: 0, overflowX: "hidden", position: "relative" }}>{children}</Box>
        </Box>

        <ChatPanel
          variant={isMobile ? "sheet" : "side"}
          open={isChatOpen}
          onClose={() => setChatDrawerOpen(false)}
        />
      </Box>

      {isMobile && <MobileBottomNav />}
    </Box>
  );
}
