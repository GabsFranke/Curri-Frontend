"use client";

import ErrorBoundary from "../components/error-boundary";
import ThemeRegistry from "../components/ThemeRegistry";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import GlobalSnackbar from "../components/common/GlobalSnackbar";
import CookieConsent from "../components/common/CookieConsent";
import WebVitals from "../components/common/WebVitals";
import Box from "@mui/material/Box";
import { Auth0Provider } from "@auth0/nextjs-auth0";
import SwrProvider from "../components/providers/SwrProvider";
import { usePathname } from "next/navigation";

export default function RootLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isDashboard = pathname?.startsWith("/dashboard");

  return (
    <Auth0Provider>
      <ThemeRegistry>
        <SwrProvider>
          <ErrorBoundary>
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
          </ErrorBoundary>
        </SwrProvider>
      </ThemeRegistry>
    </Auth0Provider>
  );
}
