/**
 * Core TypeScript interfaces and types for the CV Template Editor system
 * These types ensure type safety across template editing, CV customization, and preview components
 */

// ==================== STYLE VARIABLES INTERFACE ====================

/**
 * Flexible style variable section that can contain nested objects or primitive values.
 * This is the core building block for the dynamic style system.
 */
export interface StyleVariableSection {
  [key: string]: string | number | StyleVariableSection;
}

/**
 * Main interface for style variables with required top-level sections.
 * This structure ensures UI consistency while allowing completely flexible content.
 * As specified in the plan, only typography, colors, and layout are required.
 */
export interface StyleVariables {
  typography: StyleVariableSection;
  colors: StyleVariableSection;
  layout: StyleVariableSection;
}

// ==================== TEMPLATE INTERFACES ====================

/**
 * Template style interface matching the database TemplateStyle model
 */
export interface TemplateStyle {
  id: string;
  name: string;
  description?: string;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

/**
 * Section storage structure for template sections
 * Maps section names to their HTML content
 */
export interface TemplateSections {
  header?: string;
  summary?: string;
  experience?: string;
  education?: string;
  projects?: string;
  skills?: string;
  certifications?: string;
  awards?: string;
  publications?: string;
  volunteer_experience?: string;
  languages?: string;
}

/**
 * Section CSS storage structure
 * Maps section names to their CSS content
 */
export interface TemplateSectionCss {
  header?: string;
  summary?: string;
  experience?: string;
  education?: string;
  projects?: string;
  skills?: string;
  certifications?: string;
  awards?: string;
  publications?: string;
  volunteer_experience?: string;
  languages?: string;
}

/**
 * Core template interface matching the database Template model
 */
export interface Template {
  id: string;
  name: string;
  description?: string;
  styleIds?: string[];
  auth0_user_id: string;
  style_variables: StyleVariables;
  
  // Layout-first architecture fields
  layout_html: string;
  sections: TemplateSections;
  global_css: string;
  section_css: TemplateSectionCss;
  
  preview_image_url?: string;
  thumbnailUrl?: string; // Signed URL included in list responses
  is_public: boolean;
  created_at: Date;
  updated_at: Date;

  // Relations (populated when needed)
  styles?: TemplateStyle[];

  /** The template has a spot for the user's photo. */
  has_photo_spot?: boolean;
  /** What the server found when it rendered the template with a full CV; null when it has not been checked. */
  check?: TemplateCheck | null;
  /** The ids of the groups it is in (`GET /templates/:id`), `photo` included. */
  groups?: string[];
  /** The preview's page images (`GET /templates/:id`); empty until they are generated. */
  previewPageUrls?: string[];
}

/**
 * One template of `GET /templates`: only what a card, a picker tile and the
 * preview show. It carries no styles, HTML or CSS (`style_variables`), so a
 * template to edit or apply is fetched by id (`GET /templates/:id`).
 */
export interface TemplateListItem {
  id: string;
  name: string;
  description?: string;
  /** The style keys. */
  styleIds: string[];
  styles: { id: string; name: string }[];
  has_photo_spot: boolean;
  is_public: boolean;
  auth0_user_id: string | null;
  /** The stored key of the card image. */
  preview_image_url: string | null;
  /** The card image. */
  thumbnailUrl?: string;
  /** The page images of the large preview; empty until they are generated. */
  previewPageUrls: string[];
  check: TemplateCheck | null;
  /** How many of the user's CVs use it; only on `GET /templates/most-used`. */
  cv_count?: number;
  created_at: string;
  updated_at: string;
}

/** How the photo spot of a template stands. */
export type TemplatePhotoStatus = 'none' | 'ok' | 'hidden' | 'covered' | 'not_editable' | 'as_text';

/** The server's check of a template. Fields are CV paths such as `certifications.*.credential_url`. */
export interface TemplateCheck {
  /** CV fields the template does not show. */
  missing_fields: string[];
  /** CV fields the template shows but the page cannot edit. */
  not_editable_fields: string[];
  photo: TemplatePhotoStatus;
  render_failed: boolean;
}

/**
 * Composed template result from the composition service
 * Contains the final HTML and CSS ready for rendering
 */
export interface ComposedTemplate {
  html: string;
  css: string;
  variables: StyleVariables;
  /** The template has 3D pictures, which the server bakes from the style variables. */
  has_scenes?: boolean;
  /** The scene's source (its `scene.js`), for the browser to draw the pictures. Only with `has_scenes`, and only from a backend that serves the runtime. */
  scene_js?: string;
  /** The scale the preview draws the pictures at. */
  scene_scale?: number;
  /** The version of the runtime files (three.js and the runner) the scene is drawn with. */
  scene_runtime_version?: string;
  metadata: {
    emptySections: string[];
    undefinedVariables: string[];
  };
}

/**
 * Section status information for listing sections
 */
export interface SectionStatus {
  name: string;
  filled: boolean;
  hasCustomCss: boolean;
  type: 'array' | 'singleton';
}

// ==================== CV METADATA EXTENSIONS ====================

/**
 * Section visibility configuration for CV customization
 * Maps section keys to their visibility state
 */
export interface CVSectionVisibility {
  [sectionKey: string]: boolean;
}

/**
 * Extended CV metadata interface that includes the new editor features
 */
import { CvStatus } from "@/components/dashboard/cv-view/types/cv.types";

export interface CVMetadata {
  id: string;
  auth0_user_id: string;
  cv_name?: string;
  chat_session_id?: string;
  status: CvStatus;
  template_id: string;
  job_description?: string;
  preview_content?: Record<string, unknown>;
  pdf_storage_location_key?: string;
  is_favorite: boolean;
  style_overrides?: Partial<StyleVariables>;
  section_visibility?: CVSectionVisibility;
  section_order?: string[];
  error_message?: string;
  thumbnail_storage_location_key?: string;
  thumbnailUrl?: string; // Signed URL included in list responses
  created_at: Date;
  updated_at: Date;

  // Relations (populated when needed)
  template?: Template;
}

// ==================== STYLE EDITOR TYPES ====================

/**
 * Style control section types for organizing the editor interface
 */
export type StyleSection = "typography" | "colors" | "layout" | "breakpoints";

/**
 * Style control types for different input methods
 */
export type StyleControlType =
  | "text"
  | "color"
  | "slider"
  | "select"
  | "number"
  | "unit";

/**
 * Configuration for individual style controls within the StyleEditor
 */
export interface StyleControl {
  key: string;
  label: string;
  type: StyleControlType;
  section: StyleSection;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ label: string; value: string }>;
  unit?: string;
  description?: string;
  defaultValue: string;
}

/**
 * Validation result for style values
 */
export interface StyleValidationResult {
  isValid: boolean;
  error?: string;
  normalizedValue?: string;
}

// ==================== EDITOR CONTEXT TYPES ====================

/**
 * Editor context type to determine which features are available
 */
export type EditorContext = "template" | "cv";

/**
 * Editor mode for different states of the interface
 */
export type EditorMode = "view" | "edit" | "preview";

/**
 * Editor action types for state management
 */
export type EditorActionType =
  | "LOAD_TEMPLATE"
  | "LOAD_CV"
  | "UPDATE_STYLE_VARIABLES"
  | "UPDATE_STYLE_OVERRIDES"
  | "TOGGLE_SECTION_VISIBILITY"
  | "RESET_TO_DEFAULTS"
  | "SAVE_CHANGES"
  | "SET_DIRTY_STATE"
  | "SET_LOADING_STATE"
  | "SET_ERROR_STATE";

// ==================== API RESPONSE TYPES ====================

/**
 * API response for template operations
 */
export interface TemplateAPIResponse {
  success: boolean;
  data?: Template;
  error?: string;
  message?: string;
}

/**
 * API response for template collection queries
 */
export interface TemplateCollectionResponse {
  success: boolean;
  data?: {
    templates: Template[];
    styles: TemplateStyle[];
    total: number;
    page: number;
    limit: number;
  };
  error?: string;
  message?: string;
}

/**
 * API response for CV operations
 */
export interface CVAPIResponse {
  success: boolean;
  data?: CVMetadata;
  error?: string;
  message?: string;
}

// ==================== DEFAULT VALUES ====================

/**
 * Default style variables using the new user-centric structure
 * as specified in the plan
 */
export const DEFAULT_STYLE_VARIABLES: StyleVariables = {
  typography: {
    fontFamily: "Inter, system-ui, -apple-system, sans-serif",
    fontSize: {
      base: "11pt",
      heading1: "18pt",
      heading2: "14pt",
      heading3: "12pt",
      small: "9pt",
    },
    fontWeight: {
      normal: "400",
      bold: "600",
      light: "300",
    },
    lineHeight: "1.5",
    letterSpacing: "0",
  },
  colors: {
    theme: {
      primary: "#2563eb",
      secondary: "#64748b",
      accent: "#0ea5e9",
    },
    text: {
      primary: "#0f172a",
      secondary: "#475569",
      disabled: "#94a3b8",
    },
    backgrounds: {
      primary: "#ffffff",
      secondary: "#f8fafc",
      paper: "#ffffff",
    },
    border: "#e2e8f0",
  },
  layout: {
    margins: {
      page: "2cm",
      section: "1rem",
      element: "0.5rem",
    },
    paddings: {
      page: "0",
      section: "0.75rem",
      element: "0.25rem",
    },
    spacing: {
      xs: "0.25rem",
      sm: "0.5rem",
      md: "1rem",
      lg: "1.5rem",
      xl: "3rem",
    },
    borders: {
      radius: "0.25rem",
      width: "1px",
    },
  },
};

/**
 * Default section visibility for new CVs
 */
export const DEFAULT_SECTION_VISIBILITY: CVSectionVisibility = {
  about_me: true,
  summary: true,
  experience: true,
  education: true,
  projects: true,
  skills: true,
  certifications: false,
  awards: false,
  publications: false,
  volunteer_experience: false,
  languages: false,
};

import { DocumentData } from "@/store/documentEditingStore/types";

export function isTemplate(
  document: DocumentData | null | undefined
): document is DocumentData<Template> {
  return (
    document !== null &&
    typeof document === "object" &&
    "style_variables" in document &&
    "layout_html" in document &&
    "sections" in document
  );
}
