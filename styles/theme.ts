import { createTheme, responsiveFontSizes, Theme } from "@mui/material/styles";
import { PaletteMode } from "@mui/material";

// Shared layout constants - Modern compact design
export const drawerWidth = 72;
export const headerHeight = 48;
export const bottomNavHeight = 48;

// Common styling utilities
export const commonStyles = {
  // Box shadows - Modern and subtle
  shadows: {
    card: {
      light: "0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.02)",
      dark: "0 1px 3px rgba(0, 0, 0, 0.2), 0 1px 2px rgba(0, 0, 0, 0.1)",
    },
    cardHover: {
      light: "0 4px 8px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.02)",
      dark: "0 4px 8px rgba(0, 0, 0, 0.3), 0 2px 4px rgba(0, 0, 0, 0.15)",
    },
    small: "0 1px 2px rgba(0, 0, 0, 0.04)",
    button: {
      primary: {
        light: "0 4px 8px rgba(245, 158, 11, 0.2)",
        dark: "0 4px 8px rgba(251, 191, 36, 0.3)",
      },
      secondary: "0 2px 8px rgba(100, 116, 139, 0.2)",
    },
    dropdown: "0 4px 8px rgba(0, 0, 0, 0.1), 0 2px 4px rgba(0, 0, 0, 0.02)",
  },
  // Border radius patterns
  borderRadius: {
    small: 0.5,
    medium: 1,
    large: 2,
    chip: 2,
    card: 2,
  },
  // Common font weights
  fontWeights: {
    light: 300,
    regular: 400,
    medium: 500,
    semiBold: 600,
    bold: 700,
  },
  // Common spacing patterns
  spacing: {
    chipHeight: 22,
    buttonMinHeight: 32,
    inputHeight: 40,
  },
  // Opacity values for overlays
  opacity: {
    hover: 0.08,
    selected: 0.12,
    disabled: 0.38,
  },
  // Transitions
  transitions: {
    default: "all 0.2s ease-in-out",
    card: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
    button: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
    smooth: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
  },
};

// Modern Professional Color Palette
// Brand color: Refined curry gold with neutral, clean backgrounds
const lightPalette = {
  primary: {
    main: "#f59e0b", // Amber 500 - Professional curry gold
    light: "#fbbf24", // Amber 400 - Lighter accent
    dark: "#d97706", // Amber 600 - Rich dark curry
    contrastText: "#ffffff", // White text for better contrast
  },
  secondary: {
    main: "#64748b", // Slate 500 - Modern neutral gray
    light: "#94a3b8", // Slate 400 - Lighter gray
    dark: "#475569", // Slate 600 - Darker professional gray
    contrastText: "#ffffff",
  },
  background: {
    default: "#fafafa", // Clean, minimal off-white
    paper: "#ffffff", // Pure white for cards and panels
    alternate: "#f8fafc", // Very subtle gray for sections
  },
  text: {
    primary: "#0f172a", // Slate 900 - Deep, professional text
    secondary: "#64748b", // Slate 500 - Refined secondary text
  },
  // Semantic colors for UI states
  success: {
    main: "#059669", // Emerald 600 - For completed items
    light: "#10b981",
    dark: "#047857",
    contrastText: "#ffffff",
  },
  warning: {
    main: "#d97706", // Amber 600 - For warnings and tips
    light: "#f59e0b",
    dark: "#b45309",
    contrastText: "#ffffff",
  },
  error: {
    main: "#dc2626", // Red 600 - For errors
    light: "#ef4444",
    dark: "#b91c1c",
    contrastText: "#ffffff",
  },
  info: {
    main: "#2563eb", // Blue 600 - For information
    light: "#3b82f6",
    dark: "#1d4ed8",
    contrastText: "#ffffff",
  },
};

const darkPalette = {
  primary: {
    main: "#fbbf24", // Bright gold for dark mode - perfect contrast
    light: "#fde047", // Yellow 300 - Even brighter highlight
    dark: "#f59e0b", // Amber 500 - Rich golden dark
    contrastText: "#111827", // Dark text on gold
  },
  secondary: {
    main: "#60a5fa", // Blue 400 - Bright blue for dark mode
    light: "#93c5fd", // Blue 300
    dark: "#3b82f6", // Blue 500
    contrastText: "#111827",
  },
  background: {
    default: "#0c0a09", // Stone 950 - Warm dark background
    paper: "#1c1917", // Stone 900 - Cards and panels
    alternate: "#292524", // Stone 800 - Sections
  },
  text: {
    primary: "#fafaf9", // Stone 50 - Primary text
    secondary: "#d6d3d1", // Stone 300 - Secondary text
  },
  // Semantic colors for dark mode
  success: {
    main: "#10b981", // Emerald 500
    light: "#34d399",
    dark: "#059669",
    contrastText: "#ffffff",
  },
  warning: {
    main: "#f59e0b", // Amber 500
    light: "#fbbf24",
    dark: "#d97706",
    contrastText: "#111827",
  },
  error: {
    main: "#ef4444", // Red 500
    light: "#f87171",
    dark: "#dc2626",
    contrastText: "#ffffff",
  },
  info: {
    main: "#3b82f6", // Blue 500
    light: "#60a5fa",
    dark: "#2563eb",
    contrastText: "#ffffff",
  },
};

const getDesignTokens = (mode: PaletteMode) => ({
  palette: {
    mode,
    ...(mode === "light" ? lightPalette : darkPalette),
  },
  typography: {
    fontFamily:
      '"Inter", "Segoe UI", "Roboto", system-ui, -apple-system, sans-serif',
    h1: {
      fontSize: "2.25rem",
      fontWeight: 600,
      letterSpacing: "-0.02em",
      lineHeight: 1.2,
    },
    h2: {
      fontSize: "1.875rem",
      fontWeight: 600,
      letterSpacing: "-0.01em",
      lineHeight: 1.25,
    },
    h3: {
      fontSize: "1.5rem",
      fontWeight: 600,
      letterSpacing: "-0.01em",
      lineHeight: 1.3,
    },
    h4: {
      fontSize: "1.25rem",
      fontWeight: 600,
      lineHeight: 1.4,
    },
    h5: {
      fontSize: "1.125rem",
      fontWeight: 600,
      lineHeight: 1.4,
    },
    h6: {
      fontSize: "1rem",
      fontWeight: 600,
      lineHeight: 1.5,
    },
    body1: {
      fontSize: "1rem",
      lineHeight: 1.6,
    },
    body2: {
      fontSize: "0.875rem",
      lineHeight: 1.5,
    },
    caption: {
      fontSize: "0.75rem",
      lineHeight: 1.4,
      fontWeight: 500,
    },
    button: {
      textTransform: "none" as const,
      fontWeight: 500,
      letterSpacing: "0.01em",
    },
  },
  components: {
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: (theme.shape.borderRadius as number) * 2,
          fontWeight: 500,
          textTransform: "none" as const,
          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        }),
        containedPrimary: ({ theme }: { theme: Theme }) => ({
          background:
            theme.palette.mode === "light"
              ? `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`
              : `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.light} 100%)`,
          color: theme.palette.primary.contrastText,
          fontWeight: 600,
          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          "&:hover": {
            background:
              theme.palette.mode === "light"
                ? `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, #b45309 100%)`
                : `linear-gradient(135deg, ${theme.palette.primary.light} 0%, ${theme.palette.primary.main} 100%)`,
            transform: "translateY(-2px)",
            boxShadow:
              theme.palette.mode === "light"
                ? "0 8px 8px rgba(245, 158, 11, 0.4)"
                : "0 4px 8px rgba(251, 191, 36, 0.4)",
          },
        }),
        containedSecondary: ({ theme }: { theme: Theme }) => ({
          backgroundColor: theme.palette.secondary.main,
          color: theme.palette.secondary.contrastText,
          "&:hover": {
            backgroundColor: theme.palette.secondary.dark,
            transform: "translateY(-1px)",
            boxShadow: "0 4px 8px rgba(30, 64, 175, 0.3)",
          },
        }),
        text: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.text.primary,
          "&:hover": {
            transform: "translateY(-1px)",
          },
        }),
        outlinedPrimary: ({ theme }: { theme: Theme }) => ({
          borderColor: theme.palette.primary.main,
          color: theme.palette.primary.main,
          "&:hover": {
            backgroundColor: `${theme.palette.primary.main}15`,
            borderColor: theme.palette.primary.dark,
          },
        }),
        outlinedSecondary: ({ theme }: { theme: Theme }) => ({
          borderColor: theme.palette.secondary.main,
          color: theme.palette.secondary.main,
          "&:hover": {
            backgroundColor: `${theme.palette.secondary.main}15`,
            borderColor: theme.palette.secondary.dark,
          },
        }),
      },
    },
    MuiTab: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          fontWeight: 500,
          "&.Mui-selected": {
            color: theme.palette.primary.main,
          },
        }),
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: ({ theme }: { theme: Theme }) => ({
          backgroundColor: theme.palette.primary.main,
          height: 2,
          borderRadius: "3px 3px 0 0",
        }),
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          marginBottom: 0,
          "& .MuiOutlinedInput-root": {
            borderRadius: theme.shape.borderRadius,
            transition: "all 0.2s ease-in-out",
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: theme.palette.primary.main,
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: theme.palette.primary.main,
              borderWidth: 2,
            },
          },
          "& .MuiInputLabel-root": {
            color: theme.palette.text.secondary,
            "&.Mui-focused": {
              color: theme.palette.primary.main,
            },
          },
        }),
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          transition: "all 0.2s ease-in-out",
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
            transform: "scale(1.05)",
          },
        }),
        sizeSmall: {
          padding: 6,
        },
        sizeMedium: {
          padding: 8,
        },
        sizeLarge: {
          padding: 12,
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: ({ theme }: { theme: Theme }) => ({
          backgroundColor:
            theme.palette.mode === "dark"
              ? theme.palette.grey[800]
              : theme.palette.grey[700],
          color: theme.palette.common.white,
          fontSize: "0.75rem",
          borderRadius: theme.shape.borderRadius,
          padding: "8px 12px",
          maxWidth: 300,
        }),
        arrow: ({ theme }: { theme: Theme }) => ({
          color:
            theme.palette.mode === "dark"
              ? theme.palette.grey[800]
              : theme.palette.grey[700],
        }),
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          fontSize: "1.25rem",
          fontWeight: 600,
          color: theme.palette.text.primary,
          paddingBottom: theme.spacing(1),
        }),
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          "& .MuiTableCell-head": {
            backgroundColor: theme.palette.background.default,
            fontWeight: 600,
            fontSize: "0.875rem",
            color: theme.palette.text.primary,
          },
        }),
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderColor: theme.palette.divider,
          padding: "12px 16px",
        }),
        head: ({ theme }: { theme: Theme }) => ({
          fontWeight: 600,
          backgroundColor: theme.palette.background.default,
        }),
      },
    },
    MuiListItemText: {
      styleOverrides: {
        primary: ({ theme }: { theme: Theme }) => ({
          fontWeight: 500,
          color: theme.palette.text.primary,
        }),
        secondary: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.text.secondary,
          fontSize: "0.875rem",
        }),
      },
    },
    MuiFormControlLabel: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          marginLeft: 0,
          marginRight: theme.spacing(2),
        }),
        label: ({ theme }: { theme: Theme }) => ({
          fontSize: "0.875rem",
          color: theme.palette.text.primary,
        }),
      },
    },
    MuiBreadcrumbs: {
      styleOverrides: {
        root: {
          fontSize: "0.875rem",
        },
        separator: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.text.secondary,
          marginLeft: theme.spacing(1),
          marginRight: theme.spacing(1),
        }),
      },
    },
    MuiBadge: {
      styleOverrides: {
        badge: ({ theme }: { theme: Theme }) => ({
          backgroundColor: theme.palette.primary.main,
          color: theme.palette.primary.contrastText,
          fontWeight: 600,
          fontSize: "0.75rem",
        }),
        dot: ({ theme }: { theme: Theme }) => ({
          backgroundColor: theme.palette.primary.main,
        }),
      },
    },
    MuiPagination: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          "& .MuiPaginationItem-root": {
            borderRadius: theme.shape.borderRadius,
            fontWeight: 500,
            "&:hover": {
              backgroundColor: theme.palette.action.hover,
            },
            "&.Mui-selected": {
              backgroundColor: theme.palette.primary.main,
              color: theme.palette.primary.contrastText,
              "&:hover": {
                backgroundColor: theme.palette.primary.dark,
              },
            },
          },
        }),
      },
    },
    MuiStepLabel: {
      styleOverrides: {
        label: ({ theme }: { theme: Theme }) => ({
          fontSize: "0.875rem",
          fontWeight: 500,
          "&.Mui-active": {
            color: theme.palette.primary.main,
            fontWeight: 600,
          },
          "&.Mui-completed": {
            color: theme.palette.success.main,
            fontWeight: 500,
          },
        }),
      },
    },
  },
});

// Function to create a theme instance
export const createAppTheme = (mode: PaletteMode) => {
  let theme = createTheme(getDesignTokens(mode));
  theme = responsiveFontSizes(theme);
  return theme;
};

export const defaultTheme = createAppTheme("light");

// Helper functions for common theme patterns
export const getThemeStyles = (theme: Theme) => ({
  // Card shadows based on theme mode
  cardShadow:
    theme.palette.mode === "light"
      ? commonStyles.shadows.card.light
      : commonStyles.shadows.card.dark,

  cardHoverShadow:
    theme.palette.mode === "light"
      ? commonStyles.shadows.cardHover.light
      : commonStyles.shadows.cardHover.dark,

  // Common spacing
  chipHeight: commonStyles.spacing.chipHeight,

  // Font weights
  fontWeight: {
    medium: commonStyles.fontWeights.medium,
    semiBold: commonStyles.fontWeights.semiBold,
    bold: commonStyles.fontWeights.bold,
  },

  // Border radius patterns
  borderRadius: {
    card: commonStyles.borderRadius.card,
    chip: commonStyles.borderRadius.chip,
  },

  // Transitions
  transition: {
    default: commonStyles.transitions.default,
    card: commonStyles.transitions.card,
  },

  // Common color patterns with transparency
  withOpacity: (color: string, opacity: number) =>
    `${color}${Math.round(opacity * 255)
      .toString(16)
      .padStart(2, "0")}`,

  // Get color with specific opacity levels
  primaryWithOpacity: (opacity: 0.05 | 0.1 | 0.15 | 0.2 | 0.3) =>
    `${theme.palette.primary.main}${Math.round(opacity * 255)
      .toString(16)
      .padStart(2, "0")}`,

  secondaryWithOpacity: (opacity: 0.05 | 0.1 | 0.15 | 0.2 | 0.3) =>
    `${theme.palette.secondary.main}${Math.round(opacity * 255)
      .toString(16)
      .padStart(2, "0")}`,
});
