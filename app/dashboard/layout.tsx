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

/** Below this width the nav shows icons only, until the user chooses otherwise. */
const NAV_COLLAPSE_WIDTH = 1100;

/** localStorage key of the user's nav choice, per viewer: "1" collapsed, "0" expanded, missing for no choice. */
const NAV_COLLAPSED_KEY = "curri_nav_collapsed";

const readNavChoice = (): boolean | null => {
  try {
    const value = window.localStorage.getItem(NAV_COLLAPSED_KEY);
    return value === "1" ? true : value === "0" ? false : null;
  } catch {
    return null;
  }
};

const writeNavChoice = (collapsed: boolean) => {
  try {
    window.localStorage.setItem(NAV_COLLAPSED_KEY, collapsed ? "1" : "0");
  } catch {
    // Storage blocked: the choice holds for this visit only.
  }
};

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
  // The nav is the same on every page: as the user last set it, or collapsed on a narrow window until then.
  const [navChoice, setNavChoice] = useState<boolean | null>(readNavChoice);
  const navCollapsed = navChoice ?? isNarrow;
  const toggleNav = () => {
    setNavChoice(!navCollapsed);
    writeNavChoice(!navCollapsed);
  };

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
        // The status is unknown, so no terms modal. Counting the check as done
        // still lets the tutorial start, instead of waiting on a check that
        // will not run again until the next load.
        setConsentChecked(true);
      }
    }

    checkConsent();
  }, [user, isLoading, consentChecked, getConsentStatus]);

  // The terms come first and alone: the tutorial waits until they are known to be accepted.
  const tutorialReady = consentChecked && !showConsent;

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
      <TutorialOrchestrator ready={tutorialReady} />
      
      {/* Debug Panel - only in development */}
      <TutorialDebugPanel />

      <Box sx={{ display: "flex", width: "100%", height: "100dvh", overflow: "hidden" }}>
        {!isMobile && <DashboardNav collapsed={navCollapsed} onToggle={toggleNav} />}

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
