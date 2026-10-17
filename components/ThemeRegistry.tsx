"use client";

import * as React from "react";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { useUiStore } from "../store/uiStore";
import { createAppTheme } from "../styles/theme";
import { revealThemedPage } from "../styles/themeInitScript";

export default function ThemeRegistry({
  children,
}: {
  children: React.ReactNode;
}) {
  const { theme: themeMode } = useUiStore();
  const [themeLoaded, setThemeLoaded] = React.useState(false);

  // Create a new theme instance based on the current mode.
  const muiTheme = React.useMemo(() => createAppTheme(themeMode), [themeMode]);

  // The server and the first client render use the default theme, so the
  // page hydrates without a mismatch; the stored theme applies after mount.
  React.useEffect(() => {
    let active = true;
    Promise.resolve(useUiStore.persist.rehydrate()).finally(() => {
      if (active) setThemeLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // The head script hides the page while a stored non-default theme loads.
  React.useEffect(() => {
    if (themeLoaded) revealThemedPage();
  }, [themeLoaded]);

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <ThemeProvider theme={muiTheme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </LocalizationProvider>
  );
}
