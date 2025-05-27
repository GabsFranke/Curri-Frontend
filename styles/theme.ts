import { createTheme, responsiveFontSizes, Theme } from "@mui/material/styles"; // Import Theme
import { PaletteMode } from "@mui/material";

// Define your color palettes for light and dark modes
const lightPalette = {
  primary: {
    main: "#1976d2", // Example: Blue
    light: "#42a5f5",
    dark: "#1565c0",
    contrastText: "#fff",
  },
  secondary: {
    main: "#dc004e", // Example: Pink
    light: "#ff79b0",
    dark: "#c51162",
    contrastText: "#fff",
  },
  background: {
    default: "#f4f6f8",
    paper: "#ffffff",
  },
  text: {
    primary: "#212121",
    secondary: "#757575",
  },
};

const darkPalette = {
  primary: {
    main: "#90caf9", // Example: Lighter Blue for dark mode
    light: "#e3f2fd",
    dark: "#42a5f5",
    contrastText: "rgba(0, 0, 0, 0.87)",
  },
  secondary: {
    main: "#f48fb1", // Example: Lighter Pink for dark mode
    light: "#f8bbd0",
    dark: "#ec407a",
    contrastText: "rgba(0, 0, 0, 0.87)",
  },
  background: {
    default: "#121212", // A common dark background
    paper: "#1e1e1e", // Slightly lighter for paper elements
  },
  text: {
    primary: "#ffffff",
    secondary: "#bdbdbd",
  },
};

const getDesignTokens = (mode: PaletteMode) => ({
  palette: {
    mode,
    ...(mode === "light" ? lightPalette : darkPalette),
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontSize: "2.5rem", fontWeight: 500 },
    h2: { fontSize: "2rem", fontWeight: 500 },
    h3: { fontSize: "1.75rem", fontWeight: 500 },
    h4: { fontSize: "1.5rem", fontWeight: 500 },
    h5: { fontSize: "1.25rem", fontWeight: 500 },
    h6: { fontSize: "1rem", fontWeight: 500 },
    body1: { fontSize: "1rem" },
    body2: { fontSize: "0.875rem" },
    button: { textTransform: "none" as const }, // Keep button text case as is
  },
  spacing: 8, // Default spacing unit
  shape: {
    borderRadius: 8, // Slightly more rounded corners
  },
  components: {
    MuiAppBar: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          // Add Theme type
          backgroundColor: theme.palette.background.paper,
          color: theme.palette.text.primary,
          boxShadow: "none",
          borderBottom: `1px solid ${theme.palette.divider}`,
        }),
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          // Add any global button overrides here
        },
      },
    },
    // Add other component overrides as needed
  },
});

// Function to create a theme instance
export const createAppTheme = (mode: PaletteMode) => {
  let theme = createTheme(getDesignTokens(mode));
  theme = responsiveFontSizes(theme); // Apply responsive font sizes
  return theme;
};

// Export a default light theme for initial setup if needed,
// but the actual theme will be dynamically created based on uiStore.
export const defaultTheme = createAppTheme("light");
