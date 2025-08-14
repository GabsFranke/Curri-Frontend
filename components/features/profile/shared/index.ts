// frontend/components/features/profile/shared/index.ts

export { default as ActionButtonGroup } from "./ActionButtonGroup";
export type { ActionButtonGroupProps, ActionButton } from "./ActionButtonGroup";

export { default as SectionHeader } from "./SectionHeader";
export type { SectionHeaderProps } from "./SectionHeader";

export { default as ItemCard } from "./ItemCard";
export type { ItemCardProps } from "./ItemCard";

export { default as EmptyState } from "./EmptyState";
export type { EmptyStateProps } from "./EmptyState";

// Newly added shared components
export { default as FormModal } from "./FormModal";
export type { FormModalProps } from "./FormModal";

export { default as FormSubSection } from "./FormSubSection";
export type { FormSubSectionProps } from "./FormSubSection";

export { default as FormActionButtons } from "./FormActionButtons";
export type {
  FormActionButtonsProps,
  FormActionButton,
} from "./FormActionButtons";

export { default as HighlightsManager } from "./HighlightsManager";
// No specific props type to export for HighlightsManager as it's inline for now

// Hooks
export { useItemCardActions } from "../../../../hooks/useItemCardActions";
export type { UseItemCardActionsProps } from "../../../../hooks/useItemCardActions";
