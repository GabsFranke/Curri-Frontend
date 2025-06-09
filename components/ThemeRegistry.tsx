"use client";

import * as React from "react";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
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
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <ThemeProvider theme={muiTheme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </LocalizationProvider>
  );
}
