import { Theme } from "@mui/material/styles";
import { commonStyles, getThemeStyles } from "./theme";

/**
 * Utility functions and constants for consistent styling across the application.
 * These utilities help maintain design consistency and make it easier to use
 * the centralized theme system.
 */

// Export common styles for direct use
export { commonStyles };

/**
 * Get theme-aware styles for a component
 * @param theme - The MUI theme object
 * @returns Object containing theme-aware style utilities
 */
export const useThemeUtils = (theme: Theme) => getThemeStyles(theme);

/**
 * Common shadow patterns based on component type
 */
export const shadows = {
  card: (theme: Theme) =>
    theme.palette.mode === "light"
      ? commonStyles.shadows.card.light
      : commonStyles.shadows.card.dark,

  cardHover: (theme: Theme) =>
    theme.palette.mode === "light"
      ? commonStyles.shadows.cardHover.light
      : commonStyles.shadows.cardHover.dark,

  small: commonStyles.shadows.small,

  button: {
    primary: (theme: Theme) =>
      theme.palette.mode === "light"
        ? commonStyles.shadows.button.primary.light
        : commonStyles.shadows.button.primary.dark,
    secondary: commonStyles.shadows.button.secondary,
  },

  dropdown: commonStyles.shadows.dropdown,
};

/**
 * Common border radius patterns
 */
export const borderRadius = commonStyles.borderRadius;

/**
 * Common font weight constants
 */
export const fontWeights = commonStyles.fontWeights;

/**
 * Common spacing constants
 */
export const spacing = commonStyles.spacing;

/**
 * Common transition patterns
 */
export const transitions = commonStyles.transitions;

/**
 * Opacity values for consistent UI states
 */
export const opacity = commonStyles.opacity;

/**
 * Helper function to create colors with opacity
 * @param color - Base color (hex without #)
 * @param opacity - Opacity value (0-1)
 * @returns Color string with opacity
 */
export const withOpacity = (color: string, opacity: number): string => {
  const cleanColor = color.replace("#", "");
  const opacityHex = Math.round(opacity * 255)
    .toString(16)
    .padStart(2, "0");
  return `#${cleanColor}${opacityHex}`;
};

/**
 * Helper function to get theme colors with specific opacity levels
 */
export const getColorWithOpacity = (
  theme: Theme,
  colorPath: string,
  opacity: number
): string => {
  // Extract color from theme path (e.g., 'primary.main')
  const pathArray = colorPath.split(".");
  let color: Record<string, unknown> = theme.palette as unknown as Record<
    string,
    unknown
  >;

  for (const path of pathArray) {
    if (color && typeof color === "object" && path in color) {
      color = color[path] as Record<string, unknown>;
    } else {
      console.warn(`Invalid color path "${colorPath}" at segment "${path}"`);
      return theme.palette.primary.main; // Fallback
    }
  }

  if (typeof color !== "string") {
    console.warn(
      `Color path "${colorPath}" does not resolve to a string color value`
    );
    return theme.palette.primary.main; // Fallback
  }

  return withOpacity(color, opacity);
};

/**
 * Common color opacity levels used throughout the app
 */
export const colorOpacities = {
  hover: 0.08,
  selected: 0.12,
  background: 0.05,
  border: 0.2,
  overlay: 0.3,
} as const;

/**
 * Predefined style combinations for common UI patterns
 */
export const stylePatterns = {
  /**
   * Standard card styling with theme-aware shadows and borders
   */
  card: (theme: Theme) => ({
    borderRadius: borderRadius.card,
    boxShadow: shadows.card(theme),
    transition: transitions.card,
    border:
      theme.palette.mode === "light"
        ? `1px solid ${getColorWithOpacity(theme, "primary.main", 0.1)}`
        : "none",
    "&:hover": {
      boxShadow: shadows.cardHover(theme),
      transform: "translateY(-2px)",
      borderColor:
        theme.palette.mode === "light"
          ? getColorWithOpacity(theme, "primary.main", 0.2)
          : "transparent",
    },
  }),

  /**
   * Standard chip styling with consistent height and shadow
   */
  chip: (_theme: Theme) => ({
    height: spacing.chipHeight,
    borderRadius: borderRadius.chip,
    fontWeight: fontWeights.semiBold,
    boxShadow: shadows.small,
  }),

  /**
   * Interactive element with hover effects
   */
  interactive: (theme: Theme) => ({
    transition: transitions.default,
    cursor: "pointer",
    "&:hover": {
      backgroundColor: theme.palette.action.hover,
      transform: "translateX(2px)",
    },
  }),

  /**
   * Highlighted/featured element styling
   */
  highlighted: (theme: Theme) => ({
    borderLeft: `4px solid ${theme.palette.primary.main}`,
    backgroundColor: getColorWithOpacity(
      theme,
      "primary.main",
      colorOpacities.background
    ),
  }),

  /**
   * Header/toolbar pattern
   */
  header: (theme: Theme) => ({
    padding: theme.spacing(0),
    borderBottom: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.paper,
    display: "flex",
  }),

  /**
   * Scrollable content area
   */
  contentArea: (theme: Theme) => ({
    flexGrow: 1,
    overflowY: "auto",
    padding: theme.spacing(2),
    backgroundColor: theme.palette.background.default,
  }),

  /**
   * Input form container
   */
  inputContainer: (theme: Theme) => ({
    padding: theme.spacing(1.5),
    borderTop: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.default,
  }),

  /**
   * Compact navigation item styling - icon only
   */
  compactNavItem: (theme: Theme) => ({
    width: 48,
    height: 48,
    borderRadius: theme.spacing(1),
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: transitions.smooth,
    cursor: "pointer",
    position: "relative",
    "&:hover": {
      backgroundColor: theme.palette.background.alternate,
    },
  }),

  /**
   * Compact bottom navigation styling
   */
  compactBottomNav: (theme: Theme) => ({
    backgroundColor: theme.palette.background.paper,
    borderTop: `1px solid ${theme.palette.divider}`,
    backdropFilter: "blur(10px)",
    "& .MuiBottomNavigationAction-label": {
      fontSize: "0.65rem",
      fontWeight: fontWeights.medium,
      marginTop: theme.spacing(0.25),
    },
  }),

  /**
   * Compact sidebar container
   */
  compactSidebar: (theme: Theme) => ({
    backgroundColor: theme.palette.background.paper,
    borderRight: `1px solid ${theme.palette.divider}`,
    display: "flex",
    flexDirection: "column",
    height: "100vh",
    maxHeight: "100vh",
    position: "sticky",
    top: 0,
    overflow: "hidden",
  }),

  /**
   * Compact sidebar header
   */
  compactSidebarHeader: (theme: Theme) => ({
    padding: theme.spacing(1, 1),
    borderBottom: `1px solid ${theme.palette.divider}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    minHeight: 48,
    flexShrink: 0,
  }),
};

/**
 * Responsive utilities for consistent breakpoint usage
 */
export const responsive = {
  padding: { xs: 1, md: 2 },
  paddingLarge: { xs: 2, md: 3 },
  gap: { xs: 1, sm: 1.5, md: 2 },
  fontSize: {
    small: { xs: "0.75rem", sm: "0.875rem" },
    medium: { xs: "0.875rem", sm: "1rem" },
    large: { xs: "1rem", sm: "1.125rem" },
  },
};

/**
 * Export default object with all utilities for convenience
 */
const themeUtils = {
  commonStyles,
  shadows,
  borderRadius,
  fontWeights,
  spacing,
  transitions,
  opacity,
  withOpacity,
  getColorWithOpacity,
  colorOpacities,
  stylePatterns,
  responsive,
  useThemeUtils,
};

export default themeUtils;
