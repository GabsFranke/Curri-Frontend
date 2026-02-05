import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Paper, IconButton, Tooltip, Fade, Typography, Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  DeleteForever as DeleteForeverIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  Build as BuildIcon,
} from "@mui/icons-material";

export interface ActionToolbarProps {
  visible: boolean;
  position: { x: number; y: number } | null;
  isEditingMode: boolean;
  canDelete?: boolean;
  isDeletable?: boolean;
  deletableElementId?: string | null;
  actions?: ("edit" | "delete")[];
  onEdit: () => void;
  onDelete: (elementId: string) => void;
  onDeleteContainer?: (containerId: string) => void;
  onSave: () => void;
  onCancel: () => void;
  /** Optional iframe container ref for better positioning calculations */
  iframeContainerRef?: React.RefObject<HTMLElement | null>;
  /** Optional zoom level for position calculations */
  _zoomLevel?: number;
  /** Indicates if the element being edited has an override */
  hasOverride?: boolean;
  /** Indicates if the element is from the profile */
  isProfileItem?: boolean;
}

export const ActionToolbar: React.FC<ActionToolbarProps> = ({
  visible,
  position,
  isEditingMode,
  canDelete = true,
  isDeletable = false,
  deletableElementId = null,
  actions = ["edit", "delete"],
  onEdit,
  onDelete,
  onDeleteContainer,
  onSave,
  onCancel,
  iframeContainerRef,
  _zoomLevel = 1,
  hasOverride = false,
  isProfileItem = false,
}) => {
  const theme = useTheme();
  const [adjustedPosition, setAdjustedPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [isPositioned, setIsPositioned] = useState(false);

  // Handle mouse events to prevent toolbar from disappearing
  const handleMouseEnter = useCallback(() => {
    // Send message to iframe to prevent hiding toolbar
    if (iframeContainerRef?.current) {
      const iframe = iframeContainerRef.current.querySelector("iframe");
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage(
          {
            type: "TOOLBAR_MOUSE_ENTER",
            payload: {},
          },
          window.origin
        );
      }
    }
  }, [iframeContainerRef]);

  const handleMouseLeave = useCallback(() => {
    // Send message to iframe that mouse left toolbar
    if (iframeContainerRef?.current) {
      const iframe = iframeContainerRef.current.querySelector("iframe");
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage(
          {
            type: "TOOLBAR_MOUSE_LEAVE",
            payload: {},
          },
          window.origin
        );
      }
    }
  }, [iframeContainerRef]);

  // Calculate button count for toolbar width
  const buttonCount = useMemo(() => {
    if (isEditingMode) {
      return 2; // Save + Cancel
    }
    let count = 0;
    if (actions.includes("edit")) count++;
    if (actions.includes("delete")) count++;
    if (isDeletable && onDeleteContainer) count++; // Delete container button
    return count;
  }, [isEditingMode, actions, isDeletable, onDeleteContainer]);

  // Smart positioning logic that considers viewport, iframe bounds, and zoom level
  const calculateSmartPosition = useCallback(() => {
    if (!position) return null;

    const toolbarWidth = buttonCount * 32 + 16; // 32px per button + padding
    const toolbarHeight = 40;
    const padding = 8;
    const arrowOffset = 12; // Space for potential arrow/pointer

    let x = position.x;
    let y = position.y;

    // Get viewport dimensions
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Get iframe container bounds if available for more accurate positioning
    let containerBounds = {
      left: 0,
      top: 0,
      right: viewportWidth,
      bottom: viewportHeight,
    };
    if (iframeContainerRef?.current) {
      const rect = iframeContainerRef.current.getBoundingClientRect();
      containerBounds = {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      };
    }

    // Horizontal positioning with smart overflow handling
    if (x + toolbarWidth > containerBounds.right - padding) {
      // Try positioning to the left of the element
      x = position.x - toolbarWidth - arrowOffset;

      // If still overflows, clamp to container edge
      if (x < containerBounds.left + padding) {
        x = containerBounds.right - toolbarWidth - padding;
      }
    }

    // Ensure minimum left boundary
    if (x < containerBounds.left + padding) {
      x = containerBounds.left + padding;
    }

    // Vertical positioning with smart overflow handling
    if (y < containerBounds.top + toolbarHeight + padding) {
      // Position below the element instead of above
      y = position.y + arrowOffset + toolbarHeight;

      // If positioning below would overflow bottom, try to fit within available space
      if (y + toolbarHeight > containerBounds.bottom - padding) {
        y = containerBounds.bottom - toolbarHeight - padding;
      }
    }

    // Ensure toolbar doesn't overflow bottom
    if (y + toolbarHeight > containerBounds.bottom - padding) {
      y = containerBounds.bottom - toolbarHeight - padding;
    }

    // Ensure minimum top boundary
    if (y < containerBounds.top + padding) {
      y = containerBounds.top + padding;
    }

    return { x, y };
  }, [position, buttonCount, iframeContainerRef]);

  // Update position when inputs change
  useEffect(() => {
    if (!visible || !position) {
      setAdjustedPosition(null);
      setIsPositioned(false);
      return;
    }

    const newPosition = calculateSmartPosition();
    setAdjustedPosition(newPosition);
    setIsPositioned(true);
  }, [visible, position, calculateSmartPosition]);

  // Handle window resize and scroll events to reposition toolbar
  useEffect(() => {
    if (!visible || !position) return;

    const handleViewportChange = () => {
      const newPosition = calculateSmartPosition();
      setAdjustedPosition(newPosition);
    };

    // Debounce viewport change events
    let timeoutId: NodeJS.Timeout;
    const debouncedHandler = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleViewportChange, 16); // ~60fps
    };

    window.addEventListener("resize", debouncedHandler);
    window.addEventListener("scroll", debouncedHandler, true); // Use capture to catch all scroll events

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("resize", debouncedHandler);
      window.removeEventListener("scroll", debouncedHandler, true);
    };
  }, [visible, position, calculateSmartPosition]);

  if (!visible || !adjustedPosition || !isPositioned) return null;

  // Determine the edit status message
  const editStatusMessage = isEditingMode
    ? hasOverride
      ? "Editing override"
      : isProfileItem
      ? "Editing profile"
      : "Editing content"
    : null;

  return (
    <Fade in={visible} timeout={250}>
      <Paper
        elevation={0}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        sx={{
          position: "fixed",
          left: adjustedPosition.x,
          top: adjustedPosition.y,
          zIndex: 10000,
          display: "flex",
          flexDirection: "column",
          gap: 0,
          bgcolor: "primary.main",
          borderRadius: 2.5,
          boxShadow:
            "0 4px 20px rgba(0, 0, 0, 0.15), 0 1px 4px rgba(0, 0, 0, 0.1)",
          backdropFilter: "blur(8px)",
          transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
          "&:hover": {
            boxShadow:
              "0 6px 24px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.12)",
            transform: "translateY(-1px)",
          },
        }}
      >
        {/* Edit status indicator */}
        {editStatusMessage && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              px: 1,
              py: 0.5,
              bgcolor: hasOverride
                ? "rgba(255, 152, 0, 0.15)"
                : "rgba(255, 255, 255, 0.1)",
              borderTopLeftRadius: 10,
              borderTopRightRadius: 10,
            }}
          >
            {hasOverride && (
              <BuildIcon
                sx={{
                  fontSize: 14,
                  color: "warning.light",
                }}
              />
            )}
            <Typography
              variant="caption"
              sx={{
                color: "primary.contrastText",
                fontSize: "0.7rem",
                fontWeight: 500,
                opacity: 0.9,
              }}
            >
              {editStatusMessage}
            </Typography>
          </Box>
        )}

        {/* Action buttons */}
        <Box
          sx={{
            display: "flex",
            gap: 0.25,
            p: 0.5,
            "& .MuiIconButton-root": {
              color: "primary.contrastText",
              width: 24,
              height: 24,
              borderRadius: 1.5,
              transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
              "&:hover": {
                bgcolor: theme.palette.action.hover,
                transform: "scale(1.05)",
              },
              "&:active": {
                transform: "scale(0.95)",
              },
              "&:disabled": {
                color: theme.palette.action.disabled,
              },
            },
          }}
        >
          {!isEditingMode ? (
          <>
            {actions.includes("edit") && (
              <Tooltip title="Edit" placement="top" arrow>
                <IconButton
                  size="small"
                  onClick={onEdit}
                  aria-label="Edit element"
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {actions.includes("delete") && canDelete && (
              <Tooltip title="Delete Content" placement="top" arrow>
                <IconButton
                  size="small"
                  onClick={() => onDelete("")}
                  aria-label="Delete element content"
                  sx={{
                    "&:hover": {
                      bgcolor: `${theme.palette.error.main}33 !important`,
                    },
                  }}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {isDeletable && onDeleteContainer && (
              <Tooltip title="Delete Entire Item" placement="top" arrow>
                <IconButton
                  size="small"
                  onClick={() => onDeleteContainer(deletableElementId || "")}
                  aria-label="Delete entire item"
                  sx={{
                    "&:hover": {
                      bgcolor: `${theme.palette.error.dark}4D !important`,
                    },
                    border: `1px solid ${theme.palette.divider}`,
                  }}
                >
                  <DeleteForeverIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </>
        ) : (
          <>
            <Tooltip title="Save (Enter)" placement="top" arrow>
              <IconButton
                size="small"
                onClick={onSave}
                aria-label="Save changes"
                sx={{
                  "&:hover": {
                    bgcolor: `${theme.palette.success.main}33 !important`,
                  },
                }}
              >
                <CheckIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Cancel (Escape)" placement="top" arrow>
              <IconButton
                size="small"
                onClick={onCancel}
                aria-label="Cancel changes"
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </>
        )}
        </Box>
      </Paper>
    </Fade>
  );
};

export default ActionToolbar;
