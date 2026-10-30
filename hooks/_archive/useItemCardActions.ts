import { useMemo } from "react";
import type { ActionButton } from "../../components/dashboard/profile/shared/_archive/ActionButtonGroup";
import { useRecentlyUpdated } from "@/hooks/useRecentlyUpdated";

// Icons
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";

export interface UseItemCardActionsProps<T = Record<string, unknown>> {
  item: T;
  suggestionType?: "new" | "updated" | null;
  onEdit: (item: T) => void;
  onDelete: (id: string) => void;
  onAiSync: (item: T) => void;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
  actionIdPrefix?: string;
  // Section key for checking recently updated items
  sectionKey?: string;
  // Allow customization of which actions to show
  showEdit?: boolean;
  showDelete?: boolean;
  showAiSync?: boolean;
  // Control whether Edit button appears in suggestion state
  allowEditInSuggestion?: boolean;
  // Show suggestion actions for recently updated items
  showSuggestionActionsForRecentlyUpdated?: boolean;
}

/**
 * Custom hook for managing item card action buttons
 * Provides consistent action button logic across different item card components
 *
 * Features:
 * - Shows Edit button in both normal and suggestion states (when allowEditInSuggestion is true)
 * - Hides Accept/Discard buttons once a suggestion is processed (removed from suggestions array)
 * - Provides consistent action button patterns across all item cards
 * - Supports customization of which actions to show via props
 * - Proper memoization for performance
 */
export function useItemCardActions<T extends { id: string }>({
  item,
  suggestionType = null,
  onEdit,
  onDelete,
  onAiSync,
  onAccept,
  onDiscard,
  actionIdPrefix = "",
  sectionKey,
  showEdit = true,
  showDelete = true,
  showAiSync = true,
  allowEditInSuggestion = true,
  showSuggestionActionsForRecentlyUpdated = true,
}: UseItemCardActionsProps<T>): ActionButton[] {
  const isSuggestion = suggestionType && onAccept && onDiscard;
  const prefix = actionIdPrefix ? `${actionIdPrefix}-` : "";

  // Check if item was recently updated via UPDATE_PROFILE_ITEM action
  // Always call the hook, but pass empty string if no sectionKey
  const isRecentlyUpdated =
    useRecentlyUpdated(sectionKey || "", item.id) && !!sectionKey;
  const shouldShowSuggestionActions =
    isSuggestion ||
    (isRecentlyUpdated &&
      showSuggestionActionsForRecentlyUpdated &&
      onAccept &&
      onDiscard);

  return useMemo(() => {
    if (shouldShowSuggestionActions) {
      // Suggestion state actions (for both regular suggestions and recently updated items)
      const suggestionActions: ActionButton[] = [
        {
          id: `${prefix}accept`,
          label: isRecentlyUpdated ? "Keep Changes" : "Accept",
          icon: CheckCircleOutlineIcon,
          onClick: () => onAccept!(item.id),
          color: "success",
        },
        {
          id: `${prefix}discard`,
          label: isRecentlyUpdated ? "Revert Changes" : "Discard",
          icon: CancelOutlinedIcon,
          onClick: () => onDiscard!(item.id),
          color: "error",
        },
      ];

      // Add Edit button to suggestion state if allowed
      if (allowEditInSuggestion && showEdit) {
        suggestionActions.unshift({
          id: `${prefix}edit`,
          label: "Edit item",
          icon: EditIcon,
          onClick: () => onEdit(item),
          color: "primary",
        });
      }

      return suggestionActions;
    }

    // Normal state actions
    const normalActions: ActionButton[] = [];

    if (showAiSync) {
      normalActions.push({
        id: `${prefix}ai-sync`,
        label: "AI Sync this item",
        icon: AutorenewIcon,
        onClick: () => onAiSync(item),
        color: "info",
      });
    }

    if (showEdit) {
      normalActions.push({
        id: `${prefix}edit`,
        label: "Edit item",
        icon: EditIcon,
        onClick: () => onEdit(item),
        color: "primary",
      });
    }

    if (showDelete) {
      normalActions.push({
        id: `${prefix}delete`,
        label: "Delete item",
        icon: DeleteIcon,
        onClick: () => onDelete(item.id),
        color: "error",
      });
    }

    return normalActions;
  }, [
    shouldShowSuggestionActions,
    isRecentlyUpdated,
    item,
    onEdit,
    onDelete,
    onAiSync,
    onAccept,
    onDiscard,
    prefix,
    showEdit,
    showDelete,
    showAiSync,
    allowEditInSuggestion,
  ]);
}
