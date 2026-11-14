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
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { setApiErrorTranslator } from "@/lib/api/errorMessages";
import logger from "../../lib/logger";

export default function RootLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // The codes come from the server, so the keys are not known to the types.
  const apiErrors = useTranslations("common.apiErrors") as unknown as {
    (code: string, params?: Record<string, string | number>): string;
    has(code: string): boolean;
  };
  const isDashboard = pathname?.startsWith("/dashboard");
  const [isLemonSqueezyLoaded, setIsLemonSqueezyLoaded] = useState(false);

  // Server errors that carry a code read in the site language; one without a message here keeps the server's text.
  useEffect(() => {
    setApiErrorTranslator((code, params) => {
      if (!apiErrors.has(code)) return undefined;
      try {
        const text = apiErrors(code, params as Record<string, string | number> | undefined);
        // A value the server did not send leaves the placeholder in the text: the server's own text is better.
        return /[{}]/.test(text) ? undefined : text;
      } catch {
        return undefined;
      }
    });
    return () => setApiErrorTranslator(null);
  }, [apiErrors]);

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
