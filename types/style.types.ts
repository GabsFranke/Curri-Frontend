/**
 * Core TypeScript interfaces and types for the CV Template Editor system
 * These types ensure type safety across template editing, CV customization, and preview components
 */

// ==================== STYLE VARIABLES INTERFACE ====================

/**
 * Core interface for style variables that define the visual theme of templates and CV overrides.
 * This interface must match the IStyleVariables interface defined in the backend.
 */
export interface IStyleVariables {
  typography: {
    fontFamily: string;
    fontSize: {
      base: string;
      heading1: string;
      heading2: string;
      heading3: string;
      small: string;
    };
    fontWeight: {
      normal: string;
      bold: string;
      light: string;
    };
    lineHeight: string;
    letterSpacing: string;
  };
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    text: {
      primary: string;
      secondary: string;
      disabled: string;
    };
    background: {
      primary: string;
      secondary: string;
      paper: string;
    };
    border: string;
  };
  layout: {
    margin: {
      page: string;
      section: string;
      element: string;
    };
    padding: {
      page: string;
      section: string;
      element: string;
    };
    spacing: {
      xs: string;
      sm: string;
      md: string;
      lg: string;
      xl: string;
    };
    borderRadius: string;
    borderWidth: string;
  };
  breakpoints: {
    mobile: string;
    tablet: string;
    desktop: string;
  };
}

// ==================== TEMPLATE INTERFACES ====================

/**
 * Template category interface matching the database TemplateCategory model
 */
export interface TemplateCategory {
  id: string;
  name: string;
  description?: string;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

/**
 * Core template interface matching the database Template model
 */
export interface Template {
  id: string;
  name: string;
  description?: string;
  categoryId?: string;
  auth0_user_id?: string;
  style_variables: IStyleVariables;
  base_css: string;
  html_template: string;
  preview_image_url?: string;
  required_tier: SubscriptionTier;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;

  // Relations (populated when needed)
  category?: TemplateCategory;
}

/**
 * Subscription tiers that determine template access
 */
export type SubscriptionTier = "FREE" | "BASIC" | "STANDARD" | "PREMIUM";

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
export interface CVMetadata {
  id: string;
  auth0_user_id: string;
  cv_name?: string;
  chat_session_id?: string;
  status: CVStatus;
  template_id: string;
  job_description_context?: string;
  preview_content?: Record<string, unknown>;
  pdf_storage_location_key?: string;
  is_favorite: boolean;
  style_overrides?: Partial<IStyleVariables>;
  section_visibility?: CVSectionVisibility;
  error_message?: string;
  created_at: Date;
  updated_at: Date;

  // Relations (populated when needed)
  template?: Template;
}

/**
 * CV status enumeration
 */
export type CVStatus =
  | "DRAFT"
  | "PREVIEW_READY"
  | "FINALIZED"
  | "ARCHIVED"
  | "ERROR";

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
    categories: TemplateCategory[];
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
 * Default style variables for new templates and fallbacks
 */
export const DEFAULT_STYLE_VARIABLES: IStyleVariables = {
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
    primary: "#2563eb",
    secondary: "#64748b",
    accent: "#0ea5e9",
    text: {
      primary: "#0f172a",
      secondary: "#475569",
      disabled: "#94a3b8",
    },
    background: {
      primary: "#ffffff",
      secondary: "#f8fafc",
      paper: "#ffffff",
    },
    border: "#e2e8f0",
  },
  layout: {
    margin: {
      page: "2cm",
      section: "1rem",
      element: "0.5rem",
    },
    padding: {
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
    borderRadius: "0.25rem",
    borderWidth: "1px",
  },
  breakpoints: {
    mobile: "320px",
    tablet: "768px",
    desktop: "1024px",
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
