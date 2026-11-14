"use client";

import { useEffect, useState } from "react";
import ErrorBoundary from "../../components/error-boundary";
import ThemeRegistry from "../../components/ThemeRegistry";
import Navbar from "../../components/layout/Navbar";
import Footer from "../../components/layout/Footer";
import GlobalSnackbar from "../../components/common/GlobalSnackbar";
import { ToastViewport } from "../../components/common/Toast";
import CookieConsent from "../../components/common/CookieConsent";
import WebVitals from "../../components/common/WebVitals";
import Box from "@mui/material/Box";
import { Auth0Provider } from "@auth0/nextjs-auth0";
import SwrProvider from "../../components/providers/SwrProvider";
import { usePathname } from "@/i18n/navigation";
import logger from "../../lib/logger";

export default function RootLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isDashboard = pathname?.startsWith("/dashboard");
  const [isLemonSqueezyLoaded, setIsLemonSqueezyLoaded] = useState(false);

  // The checkout script is needed only where a checkout opens.
  const needsLemonSqueezy = pathname === "/pricing" || !!pathname?.startsWith("/dashboard/billing");

  // Load Lemon Squeezy script dynamically
  useEffect(() => {
    // Skip if already loaded or not needed here
    if (isLemonSqueezyLoaded || !needsLemonSqueezy) {
      return;
    }

    const script = document.createElement("script");
    script.src = "https://app.lemonsqueezy.com/js/lemon.js";
    script.defer = true;
    script.onload = () => {
      logger.debug('Lemon Squeezy script loaded successfully');
      // Initialize Lemon Squeezy
      if (typeof window.createLemonSqueezy === 'function') {
        window.createLemonSqueezy();
        setIsLemonSqueezyLoaded(true);
        logger.debug('Lemon Squeezy initialized');
      }
    };
    script.onerror = (error) => {
      logger.error('Failed to load Lemon Squeezy script:', error);
    };
    
    document.body.appendChild(script);

    return () => {
      // Cleanup: remove script when component unmounts
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
      // Note: The global createLemonSqueezy function remains in memory
      // This is expected behavior as the script may be needed again
    };
  }, [isLemonSqueezyLoaded, needsLemonSqueezy]);

  return (
    <Auth0Provider>
      <ThemeRegistry>
        <SwrProvider>
          <ErrorBoundary>
            <ToastViewport aboveBottomNav={isDashboard}>
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  minHeight: "100vh",
                }}
              >
                <Navbar />
                <Box component="main" sx={{ flexGrow: 1 }}>
                  {children}
                </Box>
                {!isDashboard && <Footer />}
                <GlobalSnackbar />
                <CookieConsent />
                <WebVitals />
              </Box>
            </ToastViewport>
          </ErrorBoundary>
        </SwrProvider>
      </ThemeRegistry>
    </Auth0Provider>
  );
}
