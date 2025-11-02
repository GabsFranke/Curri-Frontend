import { ThemeConfig } from "./types";
import {
  lightPalette,
  darkPalette,
  darkSlatePalette,
  monokaiPalette,
  draculaPalette,
  oneDarkProPalette,
  oneLightPalette,
  githubDarkPalette,
  githubLightPalette,
  oceanPalette,
  forestPalette,
  sunsetPalette,
  midnightPalette,
  corporateBluePalette,
  executiveDarkPalette,
  minimalistPalette,
  creativeTealPalette,
  warmNeutralPalette,
  zenPalette,
  accessibleLightPalette,
  accessibleDarkPalette,
  highContrastLightPalette,
  highContrastDarkPalette,
  blueOrangeLightPalette,
  blueOrangeDarkPalette,
} from "./palettes";

/**
 * Theme registry - centralized configuration for all themes
 *
 * To add a new theme:
 * 1. Create a palette in palettes.ts
 * 2. Add a new entry to this registry
 * 3. That's it! The theme will automatically appear in the UI
 */
export const themeRegistry: ThemeConfig[] = [
  {
    id: "light",
    metadata: {
      name: "Curri",
      description: "Curri brand in light mode",
      mode: "light",
      category: "light",
      icon: "LightMode",
    },
    palette: lightPalette,
  },
  {
    id: "dark",
    metadata: {
      name: "Curri",
      description: "Curri brand in dark mode",
      mode: "dark",
      category: "dark",
      icon: "DarkMode",
    },
    palette: darkPalette,
  },
  {
    id: "dark-slate",
    metadata: {
      name: "Dark Slate",
      description: "Cool gray tones",
      mode: "dark",
      category: "dark",
      icon: "DarkMode",
    },
    palette: darkSlatePalette,
  },
  {
    id: "monokai",
    metadata: {
      name: "Monokai",
      description: "Classic code editor",
      mode: "dark",
      category: "dark",
      icon: "DarkMode",
    },
    palette: monokaiPalette,
  },
  {
    id: "dracula",
    metadata: {
      name: "Dracula",
      description: "Purple and pink accents",
      mode: "dark",
      category: "dark",
      icon: "NightsStay",
    },
    palette: draculaPalette,
  },
  {
    id: "one-dark-pro",
    metadata: {
      name: "One Dark Pro",
      description: "Popular VSCode theme",
      mode: "dark",
      category: "dark",
      icon: "DarkMode",
    },
    palette: oneDarkProPalette,
  },
  {
    id: "github-dark",
    metadata: {
      name: "GitHub Dark",
      description: "GitHub's dark theme",
      mode: "dark",
      category: "dark",
      icon: "DarkMode",
    },
    palette: githubDarkPalette,
  },
  {
    id: "one-light",
    metadata: {
      name: "One Light",
      description: "Popular VSCode theme",
      mode: "light",
      category: "light",
      icon: "LightMode",
    },
    palette: oneLightPalette,
  },
  {
    id: "github-light",
    metadata: {
      name: "GitHub Light",
      description: "GitHub's light theme",
      mode: "light",
      category: "light",
      icon: "LightMode",
    },
    palette: githubLightPalette,
  },
  {
    id: "ocean",
    metadata: {
      name: "Ocean",
      description: "Cool and professional",
      mode: "light",
      category: "light",
      icon: "WaterDrop",
    },
    palette: oceanPalette,
  },
  {
    id: "forest",
    metadata: {
      name: "Forest",
      description: "Natural and calm",
      mode: "light",
      category: "light",
      icon: "Park",
    },
    palette: forestPalette,
  },
  {
    id: "corporate-blue",
    metadata: {
      name: "Corporate Blue",
      description: "Traditional professional",
      mode: "light",
      category: "light",
      icon: "LightMode",
    },
    palette: corporateBluePalette,
  },
  {
    id: "minimalist",
    metadata: {
      name: "Minimalist",
      description: "Ultra-clean, zero distraction",
      mode: "light",
      category: "light",
      icon: "LightMode",
    },
    palette: minimalistPalette,
  },
  {
    id: "creative-teal",
    metadata: {
      name: "Creative Teal",
      description: "Fresh and modern",
      mode: "light",
      category: "light",
      icon: "WaterDrop",
    },
    palette: creativeTealPalette,
  },
  {
    id: "warm-neutral",
    metadata: {
      name: "Warm Neutral",
      description: "Comfortable for long sessions",
      mode: "light",
      category: "light",
      icon: "LightMode",
    },
    palette: warmNeutralPalette,
  },
  {
    id: "zen",
    metadata: {
      name: "Zen",
      description: "Calm and minimalist",
      mode: "light",
      category: "light",
      icon: "Park",
    },
    palette: zenPalette,
  },
  {
    id: "sunset",
    metadata: {
      name: "Sunset",
      description: "Warm and vibrant",
      mode: "dark",
      category: "dark",
      icon: "WbTwilight",
    },
    palette: sunsetPalette,
  },
  {
    id: "midnight",
    metadata: {
      name: "Midnight",
      description: "Deep and focused",
      mode: "dark",
      category: "dark",
      icon: "NightsStay",
    },
    palette: midnightPalette,
  },
  {
    id: "executive-dark",
    metadata: {
      name: "Executive Dark",
      description: "Premium charcoal with gold",
      mode: "dark",
      category: "dark",
      icon: "DarkMode",
    },
    palette: executiveDarkPalette,
  },
  // Accessible themes - colorblind-friendly
  {
    id: "accessible-light",
    metadata: {
      name: "Accessible Light",
      description: "Universal colorblind-friendly",
      mode: "light",
      category: "accessible",
      icon: "Accessibility",
    },
    palette: accessibleLightPalette,
  },
  {
    id: "accessible-dark",
    metadata: {
      name: "Accessible Dark",
      description: "Universal colorblind-friendly",
      mode: "dark",
      category: "accessible",
      icon: "Accessibility",
    },
    palette: accessibleDarkPalette,
  },
  {
    id: "high-contrast-light",
    metadata: {
      name: "High Contrast Light",
      description: "Maximum distinction",
      mode: "light",
      category: "accessible",
      icon: "Contrast",
    },
    palette: highContrastLightPalette,
  },
  {
    id: "high-contrast-dark",
    metadata: {
      name: "High Contrast Dark",
      description: "Maximum distinction",
      mode: "dark",
      category: "accessible",
      icon: "Contrast",
    },
    palette: highContrastDarkPalette,
  },
  {
    id: "blue-orange-light",
    metadata: {
      name: "Blue-Orange Light",
      description: "No red/green colors",
      mode: "light",
      category: "accessible",
      icon: "Palette",
    },
    palette: blueOrangeLightPalette,
  },
  {
    id: "blue-orange-dark",
    metadata: {
      name: "Blue-Orange Dark",
      description: "No red/green colors",
      mode: "dark",
      category: "accessible",
      icon: "Palette",
    },
    palette: blueOrangeDarkPalette,
  },
];

/**
 * Helper functions for theme registry
 */

// Get all theme IDs
export const getAllThemeIds = (): string[] => {
  return themeRegistry.map((theme) => theme.id);
};

// Get theme config by ID
export const getThemeConfig = (id: string): ThemeConfig | undefined => {
  return themeRegistry.find((theme) => theme.id === id);
};

// Get themes by category
export const getThemesByCategory = (
  category: "light" | "dark" | "accessible"
): ThemeConfig[] => {
  return themeRegistry.filter((theme) => theme.metadata.category === category);
};

// Get theme metadata
export const getThemeMetadata = (id: string) => {
  return getThemeConfig(id)?.metadata;
};

// Get theme palette
export const getThemePalette = (id: string) => {
  return getThemeConfig(id)?.palette;
};

// Validate theme ID
export const isValidThemeId = (id: string): boolean => {
  return themeRegistry.some((theme) => theme.id === id);
};

// Get default theme
export const getDefaultTheme = (): ThemeConfig => {
  return themeRegistry[0]; // First theme is default
};
