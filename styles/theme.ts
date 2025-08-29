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
    MuiAppBar: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          background: theme.palette.background.paper,
          color: theme.palette.text.primary,
          boxShadow:
            theme.palette.mode === "light"
              ? "0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.02)"
              : "none",
          borderBottom: `1px solid ${theme.palette.divider}`,
          backdropFilter: "blur(8px)",
        }),
      },
    },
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
    MuiCard: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: (theme.shape.borderRadius as number) * 2,
          boxShadow:
            theme.palette.mode === "light"
              ? "0 2px 8px rgba(245, 158, 11, 0.08), 0 1px 3px rgba(0, 0, 0, 0.06)"
              : "0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)",
          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          border:
            theme.palette.mode === "light"
              ? `1px solid ${theme.palette.primary.main}10`
              : "none",
          "&:hover": {
            boxShadow:
              theme.palette.mode === "light"
                ? "0 8px 25px rgba(245, 158, 11, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08)"
                : "0 4px 6px rgba(0, 0, 0, 0.1), 0 2px 4px rgba(0, 0, 0, 0.06)",
            transform: "translateY(-2px)",
            borderColor:
              theme.palette.mode === "light"
                ? `${theme.palette.primary.main}20`
                : "transparent",
          },
        }),
      },
    },
    MuiChip: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
        }),
        colorPrimary: ({ theme }: { theme: Theme }) => ({
          backgroundColor: `${theme.palette.primary.main}20`,
          color: theme.palette.primary.dark,
          "&:hover": {
            backgroundColor: `${theme.palette.primary.main}30`,
          },
        }),
        colorSecondary: ({ theme }: { theme: Theme }) => ({
          backgroundColor: `${theme.palette.secondary.main}20`,
          color: theme.palette.secondary.dark,
          "&:hover": {
            backgroundColor: `${theme.palette.secondary.main}30`,
          },
        }),
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        colorPrimary: ({ theme }: { theme: Theme }) => ({
          backgroundColor: `${theme.palette.primary.main}20`,
          "& .MuiLinearProgress-bar": {
            backgroundColor: theme.palette.primary.main,
          },
        }),
        colorSecondary: ({ theme }: { theme: Theme }) => ({
          backgroundColor: `${theme.palette.secondary.main}20`,
          "& .MuiLinearProgress-bar": {
            backgroundColor: theme.palette.secondary.main,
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
    MuiPaper: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
        }),
        elevation1: ({ theme }: { theme: Theme }) => ({
          boxShadow:
            theme.palette.mode === "light"
              ? "0 1px 3px rgba(245, 158, 11, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)"
              : "0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)",
        }),
        elevation4: ({ theme }: { theme: Theme }) => ({
          boxShadow:
            theme.palette.mode === "light"
              ? "0 4px 6px rgba(245, 158, 11, 0.1), 0 2px 4px rgba(0, 0, 0, 0.06)"
              : "0 4px 6px rgba(0, 0, 0, 0.1), 0 2px 4px rgba(0, 0, 0, 0.06)",
        }),
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)",
        }),
        standardSuccess: ({ theme }: { theme: Theme }) => ({
          backgroundColor: `${theme.palette.success.main}10`,
          border: `1px solid ${theme.palette.success.main}30`,
          color: theme.palette.success.dark,
        }),
        standardError: ({ theme }: { theme: Theme }) => ({
          backgroundColor: `${theme.palette.error.main}10`,
          border: `1px solid ${theme.palette.error.main}30`,
          color: theme.palette.error.dark,
        }),
        standardWarning: ({ theme }: { theme: Theme }) => ({
          backgroundColor: `${theme.palette.warning.main}10`,
          border: `1px solid ${theme.palette.warning.main}30`,
          color: theme.palette.warning.dark,
        }),
        standardInfo: ({ theme }: { theme: Theme }) => ({
          backgroundColor: `${theme.palette.info.main}10`,
          border: `1px solid ${theme.palette.info.main}30`,
          color: theme.palette.info.dark,
        }),
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: ({ theme }: { theme: Theme }) => ({
          borderRadius: (theme.shape.borderRadius as number) * 2,
          boxShadow:
            theme.palette.mode === "light"
              ? "0 20px 25px rgba(245, 158, 11, 0.15), 0 10px 10px rgba(0, 0, 0, 0.04)"
              : "0 20px 25px rgba(0, 0, 0, 0.3), 0 10px 10px rgba(0, 0, 0, 0.1)",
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
    MuiDialogContent: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          paddingTop: `${theme.spacing(2)} !important`,
        }),
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          padding: theme.spacing(2),
          gap: theme.spacing(1),
        }),
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          boxShadow: "0px 2px 8px rgba(0,0,0,0.15)",
          border: `1px solid ${theme.palette.divider}`,
          marginTop: theme.spacing(0.5),
        }),
        list: {
          paddingTop: 4,
          paddingBottom: 4,
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: (theme.shape.borderRadius as number) / 2,
          margin: "0 4px",
          minHeight: 36,
          transition: "all 0.2s ease-in-out",
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
            transform: "translateX(2px)",
          },
          "&.Mui-selected": {
            backgroundColor: `${theme.palette.primary.main}15`,
            color: theme.palette.primary.main,
            "&:hover": {
              backgroundColor: `${theme.palette.primary.main}25`,
            },
          },
        }),
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderColor: theme.palette.divider,
        }),
        middle: ({ theme }: { theme: Theme }) => ({
          marginLeft: theme.spacing(2),
          marginRight: theme.spacing(2),
        }),
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          backgroundColor:
            theme.palette.mode === "light"
              ? theme.palette.grey[200]
              : theme.palette.grey[800],
        }),
        rectangular: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
        }),
        rounded: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
        }),
      },
    },
    MuiAccordion: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          border: `1px solid ${theme.palette.divider}`,
          boxShadow: "none",
          "&:before": {
            display: "none",
          },
          "&.Mui-expanded": {
            margin: 0,
          },
        }),
      },
    },
    MuiAccordionSummary: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          minHeight: 48,
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
          },
          "&.Mui-expanded": {
            minHeight: 48,
          },
        }),
        content: {
          "&.Mui-expanded": {
            margin: "12px 0",
          },
        },
      },
    },
    MuiAccordionDetails: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          paddingTop: 0,
          borderTop: `1px solid ${theme.palette.divider}`,
        }),
      },
    },
    MuiSnackbar: {
      styleOverrides: {
        root: {
          "& .MuiSnackbarContent-root": {
            borderRadius: 8,
            minWidth: 288,
          },
        },
      },
    },
    MuiFormLabel: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.text.secondary,
          fontWeight: 500,
          "&.Mui-focused": {
            color: theme.palette.primary.main,
          },
        }),
      },
    },
    MuiFormControl: {
      styleOverrides: {
        root: {
          marginBottom: 8,
        },
      },
    },
    MuiFormHelperText: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          fontSize: "0.75rem",
          marginTop: 6,
          color: theme.palette.text.secondary,
        }),
      },
    },
    MuiSwitch: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          width: 42,
          height: 26,
          padding: 0,
          "& .MuiSwitch-switchBase": {
            padding: 0,
            margin: 2,
            transitionDuration: "300ms",
            "&.Mui-checked": {
              transform: "translateX(16px)",
              color: "#fff",
              "& + .MuiSwitch-track": {
                backgroundColor: theme.palette.primary.main,
                opacity: 1,
                border: 0,
              },
            },
          },
          "& .MuiSwitch-thumb": {
            boxSizing: "border-box",
            width: 22,
            height: 22,
          },
          "& .MuiSwitch-track": {
            borderRadius: 13,
            backgroundColor: theme.palette.grey[400],
            opacity: 1,
            transition: theme.transitions.create(["background-color"], {
              duration: 500,
            }),
          },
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
    MuiDrawer: {
      styleOverrides: {
        paper: ({ theme }: { theme: Theme }) => ({
          borderRight: `1px solid ${theme.palette.divider}`,
          backgroundColor: theme.palette.background.paper,
        }),
      },
    },
    MuiList: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          paddingTop: theme.spacing(1),
          paddingBottom: theme.spacing(1),
        }),
        padding: ({ theme }: { theme: Theme }) => ({
          paddingTop: theme.spacing(1),
          paddingBottom: theme.spacing(1),
        }),
      },
    },
    MuiListItem: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          marginBottom: 2,
          transition: "all 0.2s ease-in-out",
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
          },
        }),
        button: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
            transform: "translateX(4px)",
          },
        }),
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          margin: "0 4px",
          transition: "all 0.2s ease-in-out",
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
            transform: "translateX(4px)",
          },
          "&.Mui-selected": {
            backgroundColor: `${theme.palette.primary.main}15`,
            color: theme.palette.primary.main,
            "&:hover": {
              backgroundColor: `${theme.palette.primary.main}25`,
            },
          },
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
    MuiListItemIcon: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          minWidth: 40,
          color: theme.palette.text.secondary,
        }),
      },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: 4,
          padding: 8,
          "&:hover": {
            backgroundColor: `${theme.palette.primary.main}08`,
          },
          "&.Mui-checked": {
            color: theme.palette.primary.main,
          },
        }),
      },
    },
    MuiRadio: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          padding: 8,
          "&:hover": {
            backgroundColor: `${theme.palette.primary.main}08`,
          },
          "&.Mui-checked": {
            color: theme.palette.primary.main,
          },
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
    MuiSelect: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: theme.palette.primary.main,
          },
        }),
        icon: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.text.secondary,
        }),
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          "& .MuiOutlinedInput-root": {
            borderRadius: theme.shape.borderRadius,
          },
        }),
        paper: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          boxShadow: "0px 4px 8px rgba(0,0,0,0.12)",
          border: `1px solid ${theme.palette.divider}`,
          marginTop: 4,
        }),
        option: ({ theme }: { theme: Theme }) => ({
          borderRadius: 4,
          margin: "0 4px",
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
          },
          "&[aria-selected='true']": {
            backgroundColor: `${theme.palette.primary.main}15`,
            color: theme.palette.primary.main,
          },
        }),
      },
    },
    MuiSlider: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.primary.main,
          height: 6,
        }),
        thumb: ({ theme }: { theme: Theme }) => ({
          height: 20,
          width: 20,
          backgroundColor: theme.palette.primary.main,
          border: `2px solid ${theme.palette.background.paper}`,
          boxShadow: "0 2px 4px rgba(0,0,0,0.15)",
          "&:hover": {
            boxShadow: "0 4px 8px rgba(0,0,0,0.2)",
          },
        }),
        track: ({ theme }: { theme: Theme }) => ({
          backgroundColor: theme.palette.primary.main,
          border: "none",
        }),
        rail: ({ theme }: { theme: Theme }) => ({
          backgroundColor: theme.palette.grey[300],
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
    MuiFab: {
      styleOverrides: {
        root: {
          boxShadow: "0 4px 8px rgba(0,0,0,0.12)",
          "&:hover": {
            boxShadow: "0 6px 12px rgba(0,0,0,0.15)",
            transform: "translateY(-2px)",
          },
        },
        primary: ({ theme }: { theme: Theme }) => ({
          backgroundColor: theme.palette.primary.main,
          color: theme.palette.primary.contrastText,
          "&:hover": {
            backgroundColor: theme.palette.primary.dark,
          },
        }),
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          borderRadius: theme.shape.borderRadius,
          border: `1px solid ${theme.palette.divider}`,
          color: theme.palette.text.primary,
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
        }),
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          "& .MuiToggleButton-root": {
            borderColor: theme.palette.divider,
          },
        }),
      },
    },
    MuiCircularProgress: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.primary.main,
        }),
        colorSecondary: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.secondary.main,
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
    MuiBackdrop: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          backgroundColor:
            theme.palette.mode === "dark"
              ? "rgba(0, 0, 0, 0.7)"
              : "rgba(0, 0, 0, 0.5)",
        }),
      },
    },
    MuiStepper: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          padding: theme.spacing(2, 0),
        }),
      },
    },
    MuiStep: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          "& .MuiStepLabel-root .Mui-completed": {
            color: theme.palette.success.main,
          },
          "& .MuiStepLabel-root .Mui-active": {
            color: theme.palette.primary.main,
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
    MuiRating: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.warning.main,
        }),
        iconFilled: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.warning.main,
        }),
        iconEmpty: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.grey[300],
        }),
      },
    },
    // Box component overrides for common patterns found in codebase
    MuiBox: {
      variants: [
        {
          props: { variant: "flexColumn" },
          style: {
            display: "flex",
            flexDirection: "column",
          },
        },
        {
          props: { variant: "flexRow" },
          style: {
            display: "flex",
            alignItems: "center",
          },
        },
        {
          props: { variant: "header" },
          style: ({ theme }: { theme: Theme }) => ({
            padding: theme.spacing(1.5),
            borderBottom: `1px solid ${theme.palette.divider}`,
            backgroundColor: theme.palette.background.paper,
            display: "flex",
            alignItems: "center",
          }),
        },
        {
          props: { variant: "contentArea" },
          style: ({ theme }: { theme: Theme }) => ({
            flexGrow: 1,
            overflowY: "auto",
            padding: theme.spacing(2),
            backgroundColor: theme.palette.background.default,
          }),
        },
        {
          props: { variant: "inputContainer" },
          style: ({ theme }: { theme: Theme }) => ({
            padding: theme.spacing(1.5),
            borderTop: `1px solid ${theme.palette.divider}`,
            backgroundColor: theme.palette.background.default,
          }),
        },
        {
          props: { variant: "fullHeight" },
          style: {
            height: "100%",
            display: "flex",
            flexDirection: "column",
          },
        },
      ],
    },
    // MUI X DataGrid overrides
    MuiDataGrid: {
      styleOverrides: {
        root: ({ theme }: { theme: Theme }) => ({
          border: "none",
          borderRadius: theme.shape.borderRadius,
          backgroundColor: theme.palette.background.paper,
          "& .MuiDataGrid-main": {
            borderRadius: theme.shape.borderRadius,
          },
        }),
        columnHeaders: ({ theme }: { theme: Theme }) => ({
          backgroundColor: theme.palette.background.default,
          borderBottom: `2px solid ${theme.palette.divider}`,
          fontSize: "0.875rem",
          fontWeight: 600,
          color: theme.palette.text.primary,
          "& .MuiDataGrid-columnHeader": {
            paddingTop: theme.spacing(1.5),
            paddingBottom: theme.spacing(1.5),
            "&:focus": {
              outline: "none",
            },
          },
        }),
        cell: ({ theme }: { theme: Theme }) => ({
          borderBottom: `1px solid ${theme.palette.divider}`,
          fontSize: "1rem",
          padding: theme.spacing(1),
          "&:focus": {
            outline: "none",
          },
        }),
        row: ({ theme }: { theme: Theme }) => ({
          cursor: "pointer",
          transition: "all 0.2s ease-in-out",
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
          },
          "&.Mui-selected": {
            backgroundColor: `${theme.palette.primary.main}15`,
            "&:hover": {
              backgroundColor: `${theme.palette.primary.main}25`,
            },
          },
        }),
        footerContainer: ({ theme }: { theme: Theme }) => ({
          borderTop: `1px solid ${theme.palette.divider}`,
          minHeight: 52,
          backgroundColor: theme.palette.background.paper,
        }),
        columnSeparator: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.divider,
        }),
        toolbarContainer: ({ theme }: { theme: Theme }) => ({
          padding: theme.spacing(1),
          borderBottom: `1px solid ${theme.palette.divider}`,
          backgroundColor: theme.palette.background.default,
        }),
        panelWrapper: ({ theme }: { theme: Theme }) => ({
          "& .MuiPaper-root": {
            borderRadius: theme.shape.borderRadius,
            boxShadow: "0 4px 8px rgba(0,0,0,0.15)",
          },
        }),
        menuIcon: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.text.secondary,
        }),
        sortIcon: ({ theme }: { theme: Theme }) => ({
          color: theme.palette.text.secondary,
          "&.MuiDataGrid-sortIcon--sorted": {
            color: theme.palette.primary.main,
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
  cardShadow: theme.palette.mode === "light" 
    ? commonStyles.shadows.card.light 
    : commonStyles.shadows.card.dark,
  
  cardHoverShadow: theme.palette.mode === "light" 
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
  withOpacity: (color: string, opacity: number) => `${color}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
  
  // Get color with specific opacity levels
  primaryWithOpacity: (opacity: 0.05 | 0.1 | 0.15 | 0.2 | 0.3) => 
    `${theme.palette.primary.main}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
    
  secondaryWithOpacity: (opacity: 0.05 | 0.1 | 0.15 | 0.2 | 0.3) => 
    `${theme.palette.secondary.main}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
});
