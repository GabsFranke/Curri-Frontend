/**
 * Component prop interfaces for the CV Template Editor system
 * These interfaces ensure type safety for all editor components
 */

import { ReactNode } from 'react';
import { 
  IStyleVariables, 
  Template, 
  TemplateCategory, 
  CVMetadata, 
  EditorContext, 
  StyleSection, 
  StyleValidationResult,
  CVSectionVisibility
} from './style.types';
import { CvPreviewContentType } from './cv-content.types';

// ==================== LIVE PREVIEW COMPONENT PROPS ====================

/**
 * Content type for preview - can be CV data or template placeholder data
 */
export type PreviewContent = CvPreviewContentType | Record<string, unknown>;

/**
 * Props for the generic LivePreview component
 */
export interface LivePreviewProps {
  /** Content to render in the preview */
  content: PreviewContent;
  /** HTML template structure */
  htmlTemplate: string;
  /** Style variables to apply */
  styles: IStyleVariables;
  /** Base CSS rules */
  baseCss: string;
  /** Whether this is a template preview (uses placeholder data) */
  isTemplate?: boolean;
  /** Whether inline editing is enabled */
  enableInlineEdit?: boolean;
  /** Current zoom level for preview */
  zoom?: number;
  /** Preview mode - single page or paginated */
  mode?: 'single' | 'paginated';
  /** Loading state */
  loading?: boolean;
  /** Error state */
  error?: string;
  /** Custom CSS to inject */
  customCss?: string;
  /** Callback when content is changed via inline editing */
  onContentChange?: (content: PreviewContent) => void;
  /** Callback when style changes are requested */
  onStyleChange?: (styles: Partial<IStyleVariables>) => void;
  /** Callback when preview fails to load */
  onError?: (error: string) => void;
  /** Callback when preview finishes loading */
  onLoad?: () => void;
  /** CSS class for the preview container */
  className?: string;
}

/**
 * Props for CVPreview wrapper component
 */
export interface CVPreviewProps extends Omit<LivePreviewProps, 'isTemplate' | 'content'> {
  /** CV metadata containing the content and template information */
  cv: CVMetadata;
  /** Override content if different from CV metadata */
  content?: CvPreviewContentType;
}

/**
 * Props for TemplatePreview wrapper component
 */
export interface TemplatePreviewProps extends Omit<LivePreviewProps, 'isTemplate' | 'htmlTemplate' | 'baseCss'> {
  /** Template to preview */
  template: Template;
  /** Placeholder data type to use */
  placeholderType?: 'software-engineer' | 'designer' | 'marketing' | 'generic';
}

// ==================== STYLE EDITOR COMPONENT PROPS ====================

/**
 * Props for the shared StyleEditor component
 */
export interface StyleEditorProps {
  /** Current style variables */
  styles: IStyleVariables;
  /** Callback when styles are changed */
  onChange: (styles: Partial<IStyleVariables>) => void;
  /** Editor context to determine available controls */
  context: EditorContext;
  /** Whether the editor is disabled */
  disabled?: boolean;
  /** Whether to show advanced controls */
  showAdvanced?: boolean;
  /** Sections to show in the editor */
  visibleSections?: StyleSection[];
  /** Whether changes are being saved */
  saving?: boolean;
  /** Validation errors for specific style values */
  errors?: Record<string, string>;
  /** Custom validation function */
  onValidate?: (key: string, value: string) => StyleValidationResult;
  /** Callback when editor is collapsed/expanded */
  onToggleCollapsed?: (collapsed: boolean) => void;
  /** Whether the editor starts collapsed */
  defaultCollapsed?: boolean;
  /** Custom CSS class */
  className?: string;
}

/**
 * Props for individual style control components
 */
export interface StyleControlProps {
  /** Unique identifier for the control */
  id: string;
  /** Display label */
  label: string;
  /** Current value */
  value: string;
  /** Callback when value changes */
  onChange: (value: string) => void;
  /** Whether the control is disabled */
  disabled?: boolean;
  /** Validation error message */
  error?: string;
  /** Help text or description */
  helperText?: string;
  /** Whether the control is required */
  required?: boolean;
}

/**
 * Props for color picker controls
 */
export interface ColorControlProps extends StyleControlProps {
  /** Color palette presets */
  presets?: string[];
  /** Whether to show alpha channel */
  enableAlpha?: boolean;
}

/**
 * Props for slider controls
 */
export interface SliderControlProps extends StyleControlProps {
  /** Minimum value */
  min: number;
  /** Maximum value */
  max: number;
  /** Step increment */
  step?: number;
  /** Unit to display */
  unit?: string;
}

// ==================== PANEL COMPONENT PROPS ====================

/**
 * Props for TemplateEditorPanel component
 */
export interface TemplateEditorPanelProps {
  /** Template being edited (null for new template) */
  template: Template | null;
  /** Available template categories */
  categories: TemplateCategory[];
  /** Whether the panel is actively editing */
  isEditing: boolean;
  /** Whether changes are being saved */
  saving?: boolean;
  /** Whether the template is being loaded */
  loading?: boolean;
  /** Error message if any */
  error?: string;
  /** Callback when template metadata changes */
  onTemplateChange: (template: Partial<Template>) => void;
  /** Callback when style variables change */
  onStylesChange: (styles: Partial<IStyleVariables>) => void;
  /** Callback when template should be saved */
  onSave: () => void;
  /** Callback when template should be duplicated */
  onDuplicate: () => void;
  /** Callback when template should be deleted */
  onDelete: () => void;
  /** Callback when new category should be created */
  onCreateCategory: (name: string, description?: string) => void;
  /** Callback when editing mode changes */
  onEditingChange: (editing: boolean) => void;
  /** Whether user can delete this template */
  canDelete?: boolean;
  /** Whether user can make template public */
  canMakePublic?: boolean;
  /** Custom CSS class */
  className?: string;
}

/**
 * Props for CVEditorPanel component
 */
export interface CVEditorPanelProps {
  /** CV being edited */
  cv: CVMetadata;
  /** Available templates for switching */
  availableTemplates: Template[];
  /** Template categories for organizing templates */
  categories: TemplateCategory[];
  /** Whether the panel is actively editing */
  isEditing: boolean;
  /** Whether changes are being saved */
  saving?: boolean;
  /** Whether the CV is being loaded */
  loading?: boolean;
  /** Error message if any */
  error?: string;
  /** Callback when CV metadata changes */
  onCVChange: (cv: Partial<CVMetadata>) => void;
  /** Callback when style overrides change */
  onStyleOverridesChange: (overrides: Partial<IStyleVariables>) => void;
  /** Callback when section visibility changes */
  onSectionVisibilityChange: (visibility: CVSectionVisibility) => void;
  /** Callback when template should be switched */
  onTemplateSwitch: (templateId: string) => void;
  /** Callback when overrides should be reset to template defaults */
  onResetToDefaults: () => void;
  /** Callback when changes should be saved */
  onSave: () => void;
  /** Callback when editing mode changes */
  onEditingChange: (editing: boolean) => void;
  /** Custom CSS class */
  className?: string;
}

/**
 * Props for enhanced CVTemplatesPanel component
 */
export interface CVTemplatesPanelProps {
  /** Available templates */
  templates: Template[];
  /** Template categories */
  categories: TemplateCategory[];
  /** Currently selected template ID */
  selectedTemplateId?: string;
  /** Current CV being edited (for compatibility checking) */
  currentCV?: CVMetadata;
  /** Whether templates are being loaded */
  loading?: boolean;
  /** Error message if any */
  error?: string;
  /** Search query for filtering */
  searchQuery?: string;
  /** Selected category for filtering */
  selectedCategory?: string;
  /** Sort option */
  sortBy?: 'name' | 'created_at' | 'updated_at';
  /** Sort direction */
  sortDirection?: 'asc' | 'desc';
  /** Callback when template is selected */
  onTemplateSelect: (template: Template) => void;
  /** Callback when template should be previewed */
  onTemplatePreview: (template: Template) => void;
  /** Callback when search query changes */
  onSearchChange: (query: string) => void;
  /** Callback when category filter changes */
  onCategoryChange: (categoryId: string | undefined) => void;
  /** Callback when sort option changes */
  onSortChange: (sortBy: string, direction: 'asc' | 'desc') => void;
  /** Whether to show compatibility indicators */
  showCompatibility?: boolean;
  /** Custom CSS class */
  className?: string;
}

// ==================== TEMPLATE BROWSER PROPS ====================

/**
 * Props for template browser/gallery component
 */
export interface TemplateBrowserProps {
  /** Available templates */
  templates: Template[];
  /** Template categories */
  categories: TemplateCategory[];
  /** Current page number */
  page: number;
  /** Total number of pages */
  totalPages: number;
  /** Number of templates per page */
  pageSize: number;
  /** Whether templates are being loaded */
  loading?: boolean;
  /** Error message if any */
  error?: string;
  /** Current filters */
  filters: {
    category?: string;
    search?: string;
    isPublic?: boolean;
    requiredTier?: string;
  };
  /** Current sort options */
  sort: {
    field: string;
    direction: 'asc' | 'desc';
  };
  /** Callback when template is selected */
  onTemplateSelect: (template: Template) => void;
  /** Callback when filters change */
  onFiltersChange: (filters: Record<string, unknown>) => void;
  /** Callback when sort changes */
  onSortChange: (field: string, direction: 'asc' | 'desc') => void;
  /** Callback when page changes */
  onPageChange: (page: number) => void;
  /** Custom CSS class */
  className?: string;
}

// ==================== UTILITY COMPONENT PROPS ====================

/**
 * Props for section visibility toggle components
 */
export interface SectionVisibilityProps {
  /** Current section visibility state */
  visibility: CVSectionVisibility;
  /** Available sections */
  availableSections: Array<{
    key: string;
    label: string;
    description?: string;
    required?: boolean;
  }>;
  /** Callback when visibility changes */
  onChange: (visibility: CVSectionVisibility) => void;
  /** Whether toggles are disabled */
  disabled?: boolean;
  /** Custom CSS class */
  className?: string;
}

/**
 * Props for style preset selector component
 */
export interface StylePresetProps {
  /** Available style presets */
  presets: Array<{
    id: string;
    name: string;
    description?: string;
    styles: Partial<IStyleVariables>;
    preview?: string;
  }>;
  /** Current styles for comparison */
  currentStyles: IStyleVariables;
  /** Callback when preset is applied */
  onApplyPreset: (styles: Partial<IStyleVariables>) => void;
  /** Custom CSS class */
  className?: string;
}

/**
 * Props for template thumbnail component
 */
export interface TemplateThumbnailProps {
  /** Template to display */
  template: Template;
  /** Whether template is selected */
  selected?: boolean;
  /** Whether to show hover effects */
  interactive?: boolean;
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Whether to show template details */
  showDetails?: boolean;
  /** Compatibility status with current CV */
  compatibility?: 'compatible' | 'partial' | 'incompatible';
  /** Callback when thumbnail is clicked */
  onClick?: (template: Template) => void;
  /** Callback when preview is requested */
  onPreview?: (template: Template) => void;
  /** Custom CSS class */
  className?: string;
}

// ==================== MODAL AND DIALOG PROPS ====================

/**
 * Props for template creation/editing modal
 */
export interface TemplateModalProps {
  /** Whether modal is open */
  open: boolean;
  /** Template being edited (null for new template) */
  template?: Template;
  /** Available categories */
  categories: TemplateCategory[];
  /** Whether template is being saved */
  saving?: boolean;
  /** Callback when modal should be closed */
  onClose: () => void;
  /** Callback when template should be saved */
  onSave: (template: Partial<Template>) => void;
  /** Callback when new category should be created */
  onCreateCategory?: (name: string, description?: string) => void;
}

/**
 * Props for confirmation dialogs
 */
export interface ConfirmationDialogProps {
  /** Whether dialog is open */
  open: boolean;
  /** Dialog title */
  title: string;
  /** Dialog message/content */
  message: string | ReactNode;
  /** Confirm button text */
  confirmText?: string;
  /** Cancel button text */
  cancelText?: string;
  /** Whether action is dangerous */
  dangerous?: boolean;
  /** Whether confirmation is in progress */
  loading?: boolean;
  /** Callback when confirmed */
  onConfirm: () => void;
  /** Callback when cancelled */
  onCancel: () => void;
}
