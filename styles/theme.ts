import { createTheme, responsiveFontSizes, Theme } from "@mui/material/styles";
import { getThemeConfig, getDefaultTheme, DEFAULT_THEME_ID } from "./themes/registry";
import { getFilledShade, getReadableContrastText, getReadableText, getTint } from "./themes/tint";
import type { ThemeVariant } from "./themes/types";
import { createTokens } from "./tokens";

// Re-export theme types and utilities
export type { ThemeVariant, ThemeConfig, ThemeMetadata } from "./themes/types";
export {
  themeRegistry,
  getAllThemeIds,
  getThemeConfig,
  getThemesByCategory,
  getThemeMetadata,
  getThemePalette,
  isValidThemeId,
  getDefaultTheme,
} from "./themes/registry";
export { getTint, getReadableText, getFilledShade } from "./themes/tint";
export type { DesignTokens } from "./tokens";

// Shared layout constants - Modern compact design
export const drawerWidth = 72;
export const headerHeight = 48;
export const bottomNavHeight = 64;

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

/**
 * The outline a button shows under keyboard focus (MUI's `Mui-focusVisible`,
 * never on a mouse click): the 2px primary ring of `focusRing`, drawn close.
 */
const keyboardFocusRing = (theme: Theme) => ({
  outline: `2px solid ${theme.palette.primary.main}`,
  outlineOffset: 2,
});

const getDesignTokens = (variant: ThemeVariant) => {
  const themeConfig = getThemeConfig(variant) || getDefaultTheme();
  const { mode } = themeConfig.metadata;
  const { primary, success, warning, error, info, background } = themeConfig.palette;
  const tokens = createTokens(mode);
  // Each colour carries its tint (soft fill and line), a text shade that
  // reads on every surface and a label that reads on main; see styles/mui.d.ts.
  const withRoles = (color: typeof primary) => ({
    ...color,
    contrastText: getReadableContrastText(color),
    ...getTint(color, mode),
    text: getReadableText(color, background, mode),
  });
  const accent = withRoles(primary);

  return {
    palette: {
      mode,
      ...themeConfig.palette,
      primary: accent,
      // Themes have no secondary colour: a stray color="secondary" shows the main one.
      secondary: accent,
      success: withRoles(success),
      warning: withRoles(warning),
      error: withRoles(error),
      info: withRoles(info),
    },
    tokens,
    typography: {
      fontFamily: tokens.font.body,
      h1: {
        fontFamily: tokens.font.display,
        fontSize: "2.25rem",
        fontWeight: 600,
        letterSpacing: "-0.02em",
        lineHeight: 1.2,
      },
      h2: {
        fontFamily: tokens.font.display,
        fontSize: "1.875rem",
        fontWeight: 600,
        letterSpacing: "-0.01em",
        lineHeight: 1.25,
      },
      h3: {
        fontFamily: tokens.font.display,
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
      // The small mono label above a group: "Requirements".
      eyebrow: {
        fontFamily: tokens.font.mono,
        fontSize: "0.656rem",
        fontWeight: 500,
        letterSpacing: "0.12em",
        lineHeight: 1.2,
        textTransform: "uppercase" as const,
      },
      // The label under an icon in the nav rail: "Applications" fits 72px.
      navLabel: {
        fontSize: "0.656rem",
        fontWeight: 500,
        lineHeight: 1.2,
      },
      // The letter in a company's tile.
      monogram: {
        fontFamily: tokens.font.display,
        fontSize: "0.875rem",
        fontWeight: 650,
        lineHeight: 1,
      },
    },
    components: {
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          // The colour variants live here because MUI 9 only resolves root, the variant key and size/flag keys for Button overrides.
          root: ({ theme }: { theme: Theme }) => ({
            borderRadius: (theme.shape.borderRadius as number) * 2,
            fontWeight: 500,
            textTransform: "none" as const,
            transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            "&.Mui-focusVisible": keyboardFocusRing(theme),
            variants: [
              {
                props: { variant: "contained", color: "primary" },
                // The label only ever sits on main and the shade it reads on (getFilledShade).
                style: {
                  background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${getFilledShade(theme.palette.primary)} 100%)`,
                  color: theme.palette.primary.contrastText,
                  fontWeight: 600,
                  transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                  "&:hover": {
                    background:
                      theme.palette.mode === "light"
                        ? getFilledShade(theme.palette.primary)
                        : `linear-gradient(135deg, ${getFilledShade(theme.palette.primary)} 0%, ${theme.palette.primary.main} 100%)`,
                    transform: "translateY(-2px)",
                    boxShadow: `0 6px 12px ${theme.palette.primary.main}40`,
                  },
                  // Without this the gradient (and its hover lift) stays on a disabled button, which then looks enabled.
                  "&.Mui-disabled, &.Mui-disabled:hover": {
                    background: theme.palette.action.disabledBackground,
                    color: theme.palette.action.disabled,
                    boxShadow: "none",
                    transform: "none",
                  },
                },
              },
              {
                props: { variant: "outlined", color: "primary" },
                style: {
                  borderColor: theme.palette.primary.main,
                  color: theme.palette.primary.main,
                  "&:hover": {
                    backgroundColor: `${theme.palette.primary.main}15`,
                    borderColor: theme.palette.primary.dark,
                  },
                },
              },
            ],
          }),
          text: ({ theme }: { theme: Theme }) => ({
            color: theme.palette.text.primary,
            "&:hover": {
              transform: "translateY(-1px)",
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
      // Every outlined input (text fields, selects, autocompletes) takes the input radius.
      // Inputs with their own radius set it in `sx`, which wins over this.
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: `${tokens.radius.sm}px`,
          },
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
            "&.Mui-focusVisible": keyboardFocusRing(theme),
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
                  backgroundColor: getFilledShade(theme.palette.primary),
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
  };
};

// Function to create a theme instance
export const createAppTheme = (variant: ThemeVariant = DEFAULT_THEME_ID) => {
  let theme = createTheme(getDesignTokens(variant));
  theme = responsiveFontSizes(theme);
  return theme;
};

export const defaultTheme = createAppTheme(DEFAULT_THEME_ID);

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
});
