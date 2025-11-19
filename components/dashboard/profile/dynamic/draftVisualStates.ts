/**
 * Draft Visual States
 * 
 * Centralized styling configuration for draft item visual states.
 * Provides consistent styling across DynamicItemCard and DynamicSingleItemCard.
 * 
 * Features:
 * - Distinct borders and backgrounds for each state
 * - State badge configurations
 * - Smooth transitions
 * - Dark mode support
 * 
 */

import { Theme, alpha } from '@mui/material';
import {
  SmartToy as SmartToyIcon,
  Person as PersonIcon,
  FileDownload as ImportIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import { CreatorType } from '@/types/profile-schema.types';

// ==================== TYPES ====================

/**
 * Visual state of an item
 */
export type ItemVisualState = 
  | 'active'           // Normal active item
  | 'active-pending'   // Active item with pending changes (has drafts)
  | 'draft-agent'      // Draft created by AI agent
  | 'draft-user'       // Draft created by user
  | 'conflict'         // Item with conflicts
  | 'editing';         // Item currently being edited

/**
 * State badge configuration
 */
export interface StateBadgeConfig {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: React.ComponentType<any>;
  label: string;
  color: 'error' | 'warning' | 'info' | 'success' | 'primary' | 'secondary';
  variant?: 'filled' | 'outlined';
}

/**
 * Creator badge configuration
 */
export interface CreatorBadgeConfig {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: React.ComponentType<any>;
  label: string;
  color: 'primary' | 'info' | 'secondary';
}

/**
 * Card style configuration
 */
export interface CardStyleConfig {
  border: string;
  borderColor: string;
  bgcolor: string;
  transition: string;
}

// ==================== CONSTANTS ====================

/**
 * Transition configuration for smooth animations
 */
export const TRANSITION_CONFIG = {
  duration: '0.3s',
  timing: 'ease-in-out',
  properties: ['border-color', 'background-color', 'box-shadow', 'transform'],
};

/**
 * Default transition string
 */
export const DEFAULT_TRANSITION = `all ${TRANSITION_CONFIG.duration} ${TRANSITION_CONFIG.timing}`;

/**
 * Border widths for different states
 */
export const BORDER_WIDTHS = {
  active: '1px',
  draft: '2px',
  conflict: '2px',
  editing: '2px',
};

/**
 * Background opacity for different states
 */
export const BACKGROUND_OPACITY = {
  draft: 0.05,
  conflict: 0.05,
  editing: 0.05,
};

// ==================== CREATOR BADGE CONFIG ====================

/**
 * Creator badge configurations
 */
export const CREATOR_BADGE_CONFIG: Record<CreatorType, CreatorBadgeConfig> = {
  USER: {
    icon: PersonIcon,
    label: 'You',
    color: 'primary',
  },
  AGENT: {
    icon: SmartToyIcon,
    label: 'AI',
    color: 'info',
  },
  IMPORT: {
    icon: ImportIcon,
    label: 'Import',
    color: 'secondary',
  },
};

// ==================== STATE BADGE CONFIG ====================

/**
 * Get state badge configuration based on visual state
 */
export function getStateBadgeConfig(state: ItemVisualState): StateBadgeConfig | null {
  switch (state) {
    case 'conflict':
      return {
        icon: WarningIcon,
        label: 'Conflict',
        color: 'error',
        variant: 'filled',
      };
    case 'active-pending':
      return {
        icon: SmartToyIcon,
        label: 'Changed',
        color: 'info',
        variant: 'filled',
      };
    case 'draft-agent':
      return {
        icon: SmartToyIcon,
        label: 'New',
        color: 'success',
        variant: 'filled',
      };
    case 'draft-user':
      return {
        icon: PersonIcon,
        label: 'Unsaved',
        color: 'warning',
        variant: 'filled',
      };
    case 'active':
    case 'editing':
    default:
      return null;
  }
}

// ==================== CARD STYLE CONFIG ====================

/**
 * Get card style configuration based on visual state
 * 
 * Provides distinct borders and backgrounds for each state with dark mode support.
 */
export function getCardStyle(state: ItemVisualState, theme: Theme): CardStyleConfig {
  const { palette } = theme;
  
  switch (state) {
    case 'conflict':
      return {
        border: `${BORDER_WIDTHS.conflict} solid`,
        borderColor: palette.error.main,
        bgcolor: alpha(palette.error.main, BACKGROUND_OPACITY.conflict),
        transition: DEFAULT_TRANSITION,
      };
      
    case 'active-pending':
      return {
        border: `${BORDER_WIDTHS.draft} solid`,
        borderColor: palette.info.main,
        bgcolor: alpha(palette.info.main, BACKGROUND_OPACITY.draft),
        transition: DEFAULT_TRANSITION,
      };
      
    case 'draft-agent':
      return {
        border: `${BORDER_WIDTHS.draft} solid`,
        borderColor: palette.info.main,
        bgcolor: alpha(palette.info.main, BACKGROUND_OPACITY.draft),
        transition: DEFAULT_TRANSITION,
      };
      
    case 'draft-user':
      return {
        border: `${BORDER_WIDTHS.draft} solid`,
        borderColor: palette.warning.main,
        bgcolor: alpha(palette.warning.main, BACKGROUND_OPACITY.draft),
        transition: DEFAULT_TRANSITION,
      };
      
    case 'editing':
      return {
        border: `${BORDER_WIDTHS.editing} solid`,
        borderColor: palette.primary.main,
        bgcolor: alpha(palette.primary.main, BACKGROUND_OPACITY.editing),
        transition: DEFAULT_TRANSITION,
      };
      
    case 'active':
    default:
      return {
        border: `${BORDER_WIDTHS.active} solid`,
        borderColor: palette.divider,
        bgcolor: palette.background.paper,
        transition: DEFAULT_TRANSITION,
      };
  }
}

/**
 * Get hover style for cards
 * 
 * Provides subtle elevation on hover with smooth transition.
 */
export function getCardHoverStyle(theme: Theme) {
  return {
    boxShadow: theme.shadows[4],
    transform: 'translateY(-2px)',
  };
}

/**
 * Get focus style for cards (accessibility)
 */
export function getCardFocusStyle(theme: Theme) {
  return {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: '2px',
  };
}

// ==================== HELPER FUNCTIONS ====================

/**
 * Determine visual state from item properties
 */
export function determineVisualState(
  isDraft: boolean,
  isConflict: boolean,
  isAgentCreated: boolean,
  isEditing: boolean,
  hasPendingChanges?: boolean
): ItemVisualState {
  if (isConflict) {
    return 'conflict';
  }
  
  if (isEditing) {
    return 'editing';
  }
  
  if (isDraft) {
    return isAgentCreated ? 'draft-agent' : 'draft-user';
  }
  
  // Active item with pending changes (has drafts)
  if (hasPendingChanges) {
    return 'active-pending';
  }
  
  return 'active';
}

/**
 * Get accessible label for visual state
 */
export function getStateAriaLabel(state: ItemVisualState): string {
  switch (state) {
    case 'conflict':
      return 'This item has conflicting versions that need to be resolved';
    case 'active-pending':
      return 'This item has pending changes awaiting your review';
    case 'draft-agent':
      return 'This is an AI-suggested draft awaiting your review';
    case 'draft-user':
      return 'This is an unsaved draft';
    case 'editing':
      return 'This item is currently being edited';
    case 'active':
    default:
      return 'This is an active item';
  }
}

/**
 * Get color for state (for use in other components)
 */
export function getStateColor(state: ItemVisualState, theme: Theme): string {
  switch (state) {
    case 'conflict':
      return theme.palette.error.main;
    case 'active-pending':
      return theme.palette.info.main;
    case 'draft-agent':
      return theme.palette.info.main;
    case 'draft-user':
      return theme.palette.warning.main;
    case 'editing':
      return theme.palette.primary.main;
    case 'active':
    default:
      return theme.palette.divider;
  }
}

/**
 * Check if state requires user action
 */
export function requiresUserAction(state: ItemVisualState): boolean {
  return state === 'conflict' || state === 'active-pending' || state === 'draft-agent' || state === 'draft-user';
}

/**
 * Get priority level for state (for sorting/filtering)
 */
export function getStatePriority(state: ItemVisualState): number {
  switch (state) {
    case 'conflict':
      return 1; // Highest priority
    case 'active-pending':
      return 2;
    case 'draft-agent':
      return 3;
    case 'draft-user':
      return 4;
    case 'editing':
      return 5;
    case 'active':
    default:
      return 6; // Lowest priority
  }
}

// ==================== ANIMATION KEYFRAMES ====================

/**
 * Pulse animation for conflict state
 */
export const pulseAnimation = {
  '@keyframes pulse': {
    '0%': {
      boxShadow: '0 0 0 0 rgba(244, 67, 54, 0.4)',
    },
    '70%': {
      boxShadow: '0 0 0 10px rgba(244, 67, 54, 0)',
    },
    '100%': {
      boxShadow: '0 0 0 0 rgba(244, 67, 54, 0)',
    },
  },
};

/**
 * Shimmer animation for draft state
 */
export const shimmerAnimation = {
  '@keyframes shimmer': {
    '0%': {
      backgroundPosition: '-1000px 0',
    },
    '100%': {
      backgroundPosition: '1000px 0',
    },
  },
};

/**
 * Get animation style for state
 */
export function getStateAnimation(state: ItemVisualState, theme: Theme) {
  switch (state) {
    case 'conflict':
      return {
        animation: 'pulse 2s infinite',
        ...pulseAnimation,
      };
    case 'active-pending':
    case 'draft-agent':
    case 'draft-user':
      // Subtle shimmer effect on items with pending changes
      return {
        position: 'relative' as const,
        overflow: 'hidden' as const,
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: `linear-gradient(90deg, transparent, ${alpha(theme.palette.common.white, 0.1)}, transparent)`,
          animation: 'shimmer 3s infinite',
          pointerEvents: 'none',
        },
        ...shimmerAnimation,
      };
    default:
      return {};
  }
}

// ==================== EXPORTS ====================

const draftVisualStatesExports = {
  CREATOR_BADGE_CONFIG,
  getStateBadgeConfig,
  getCardStyle,
  getCardHoverStyle,
  getCardFocusStyle,
  determineVisualState,
  getStateAriaLabel,
  getStateColor,
  requiresUserAction,
  getStatePriority,
  getStateAnimation,
  DEFAULT_TRANSITION,
  BORDER_WIDTHS,
  BACKGROUND_OPACITY,
};

export default draftVisualStatesExports;
