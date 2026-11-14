import type { Metadata } from "next";
import "./globals.css";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import DefaultLocaleProvider from "../components/common/DefaultLocaleProvider";
import RootLayoutClient from "./[locale]/RootLayoutClient";
import NotFound from "./[locale]/not-found";
import { fontClassNames } from "../styles/fonts";
import { themeInitScript } from "../styles/themeInitScript";

export const metadata: Metadata = {
  title: "Page not found",
};

/** The 404 for a URL no route matches: a whole page, as no layout wraps it. Same content and chrome as not-found.tsx. */
export default function GlobalNotFound() {
  return (
    // The theme script may hide <html> before hydration.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={fontClassNames}>
        <AppRouterCacheProvider>
          {/* No locale in the URL to read: the default locale's site. */}
          <DefaultLocaleProvider>
            <RootLayoutClient>
              <NotFound />
            </RootLayoutClient>
          </DefaultLocaleProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
