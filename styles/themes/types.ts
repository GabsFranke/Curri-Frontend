import { PaletteMode } from "@mui/material";

/**
 * Theme variant identifier
 */
export type ThemeVariant = string;

/**
 * Color palette structure for a theme
 */
export interface ThemePalette {
  primary: {
    main: string;
    light: string;
    dark: string;
    contrastText: string;
  };
  secondary: {
    main: string;
    light: string;
    dark: string;
    contrastText: string;
  };
  background: {
    default: string;
    paper: string;
    alternate: string;
  };
  text: {
    primary: string;
    secondary: string;
  };
  success: {
    main: string;
    light: string;
    dark: string;
    contrastText: string;
  };
  warning: {
    main: string;
    light: string;
    dark: string;
    contrastText: string;
  };
  error: {
    main: string;
    light: string;
    dark: string;
    contrastText: string;
  };
  info: {
    main: string;
    light: string;
    dark: string;
    contrastText: string;
  };
}

/**
 * Theme metadata for UI display
 */
export interface ThemeMetadata {
  name: string;
  description: string;
  mode: PaletteMode;
  category?: "light" | "dark" | "accessible";
  icon?: string;
}

/**
 * Complete theme configuration
 */
export interface ThemeConfig {
  id: ThemeVariant;
  metadata: ThemeMetadata;
  palette: ThemePalette;
}
