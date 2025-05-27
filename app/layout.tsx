"use client";

import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
// import { ThemeProvider } from "@mui/material/styles"; // ThemeProvider is now in ThemeRegistry
// import theme from "../styles/theme"; // Theme is now handled by ThemeRegistry
import AuthButtons from "../components/layout/AuthButtons";
import { Auth0Provider } from "@auth0/nextjs-auth0";
import ErrorBoundary from "../components/error-boundary";
import ThemeRegistry from "../components/ThemeRegistry"; // Import the new ThemeRegistry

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
            {" "}
            {/* Wrap with ThemeRegistry */}
            <ErrorBoundary>
              <AuthButtons />
              {children}
            </ErrorBoundary>
          </ThemeRegistry>
        </Auth0Provider>
      </body>
    </html>
  );
}
