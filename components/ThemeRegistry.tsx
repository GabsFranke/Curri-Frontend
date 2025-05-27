"use client";

import * as React from "react";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { useUiStore } from "../store/uiStore";
import { createAppTheme } from "../styles/theme";

export default function ThemeRegistry({
  children,
}: {
  children: React.ReactNode;
}) {
  const { theme: themeMode } = useUiStore();
  const [mounted, setMounted] = React.useState(false);

  // Create a new theme instance based on the current mode.
  const muiTheme = React.useMemo(() => createAppTheme(themeMode), [themeMode]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Prevent FOUC (Flash of Unstyled Content) by not rendering until mounted on client
  if (!mounted) {
    return null;
  }

  return (
    <ThemeProvider theme={muiTheme}>
      {/* CssBaseline kickstarts an elegant, consistent, and simple baseline to build upon. */}
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
