/**
 * @file Centralized font definitions for the frontend application.
 * @description This file exports a standardized list of fonts available for use in CV templates and the UI.
 * It ensures consistency and simplifies font management.
 *
 * @important
 * This file MUST be kept in sync with `backend/src/common/config/fonts.ts`.
 * Any changes made here must be replicated in the backend file.
 */

/**
 * Defines the structure for a font definition.
 */
export interface FontDefinition {
  /** The human-readable name of the font (e.g., "Roboto"). */
  label: string;
  /** The exact CSS `font-family` value (e.g., "'Roboto', sans-serif"). */
  value: string;
  /** The source of the font, e.g., "google" for Google Fonts or "system" for web-safe fonts. */
  provider: "google" | "system";
  /** An array of supported font weights. */
  weights: (string | number)[];
}

/**
 * A curated list of fonts available for CV templates.
 * This list is used to populate font selection UI and to inform the backend agent
 * of the available choices.
 */
export const AVAILABLE_FONTS: FontDefinition[] = [
  // Google Fonts
  {
    label: "Roboto",
    value: "'Roboto', sans-serif",
    provider: "google",
    weights: [300, 400, 500, 700],
  },
  {
    label: "Open Sans",
    value: "'Open Sans', sans-serif",
    provider: "google",
    weights: [300, 400, 600, 700],
  },
  {
    label: "Lato",
    value: "'Lato', sans-serif",
    provider: "google",
    weights: [300, 400, 700],
  },
  {
    label: "Montserrat",
    value: "'Montserrat', sans-serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "Merriweather",
    value: "'Merriweather', serif",
    provider: "google",
    weights: [300, 400, 700],
  },
  {
    label: "Playfair Display",
    value: "'Playfair Display', serif",
    provider: "google",
    weights: [400, 500, 600, 700],
  },
  {
    label: "Raleway",
    value: "'Raleway', sans-serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "Source Sans Pro",
    value: "'Source Sans Pro', sans-serif",
    provider: "google",
    weights: [300, 400, 600, 700],
  },
  {
    label: "Noto Sans",
    value: "'Noto Sans', sans-serif",
    provider: "google",
    weights: [400, 500, 600, 700],
  },
  {
    label: "PT Serif",
    value: "'PT Serif', serif",
    provider: "google",
    weights: [400, 700],
  },

  // Additional CV-optimized Google Fonts
  {
    label: "Inter",
    value: "'Inter', sans-serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "IBM Plex Sans",
    value: "'IBM Plex Sans', sans-serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "IBM Plex Serif",
    value: "'IBM Plex Serif', serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "Crimson Text",
    value: "'Crimson Text', serif",
    provider: "google",
    weights: [400, 600, 700],
  },
  {
    label: "Source Serif Pro",
    value: "'Source Serif Pro', serif",
    provider: "google",
    weights: [300, 400, 600, 700],
  },
  {
    label: "Work Sans",
    value: "'Work Sans', sans-serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "Libre Baskerville",
    value: "'Libre Baskerville', serif",
    provider: "google",
    weights: [400, 700],
  },
  {
    label: "Karla",
    value: "'Karla', sans-serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "Cormorant Garamond",
    value: "'Cormorant Garamond', serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "Fira Sans",
    value: "'Fira Sans', sans-serif",
    provider: "google",
    weights: [300, 400, 500, 600, 700],
  },
  {
    label: "Nunito Sans",
    value: "'Nunito Sans', sans-serif",
    provider: "google",
    weights: [300, 400, 600, 700],
  },

  // System Fonts (Web Safe)
  {
    label: "Arial",
    value: "Arial, Helvetica, sans-serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "Verdana",
    value: "Verdana, Geneva, sans-serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "Georgia",
    value: "Georgia, serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "Times New Roman",
    value: "'Times New Roman', Times, serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "Calibri",
    value: "Calibri, Candara, Segoe, 'Segoe UI', Optima, Arial, sans-serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "Segoe UI",
    value: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "Helvetica Neue",
    value: "'Helvetica Neue', Helvetica, Arial, sans-serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "Avenir",
    value: "Avenir, 'Avenir Next', Helvetica, Arial, sans-serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "San Francisco",
    value:
      "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', sans-serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
  {
    label: "Trebuchet MS",
    value: "'Trebuchet MS', Helvetica, sans-serif",
    provider: "system",
    weights: ["normal", "bold"],
  },
];