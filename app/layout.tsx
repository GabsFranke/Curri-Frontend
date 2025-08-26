"use client";

import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ErrorBoundary from "../components/error-boundary";
import ThemeRegistry from "../components/ThemeRegistry";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import GlobalSnackbar from "../components/common/GlobalSnackbar";
import Box from "@mui/material/Box";
import { Auth0Provider } from "@auth0/nextjs-auth0";
import SwrProvider from "../components/providers/SwrProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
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
                  <Footer />
                  <GlobalSnackbar />
                </Box>
              </ErrorBoundary>
            </SwrProvider>
          </ThemeRegistry>
        </Auth0Provider>
      </body>
    </html>
  );
}
