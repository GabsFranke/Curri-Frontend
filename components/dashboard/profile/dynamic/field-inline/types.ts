/**
 * Types for DynamicFieldInline component
 */

import { FieldDefinition, ValidationError } from "@/types/profile-schema.types";

export interface DynamicFieldInlineProps {
  /** Field definition from schema */
  field: FieldDefinition;

  /** Current field value */
  value: unknown;

  /** Callback when value changes */
  onChange: (value: unknown) => Promise<void>;

  /** Validation errors */
  errors?: ValidationError[];

  /** Whether the field is disabled */
  disabled?: boolean;

  /** Whether to show in compact mode (smaller spacing) */
  compact?: boolean;

  /** Additional CSS class name */
  className?: string;

  /** Whether to hide the label */
  hideLabel?: boolean;

  /** Whether to show empty state */
  showEmpty?: boolean;
}

export interface FieldEditState {
  isEditing: boolean;
  editValue: unknown;
  isSaving: boolean;
}
