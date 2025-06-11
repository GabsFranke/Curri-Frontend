"use client";

import React from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { SvgIconProps } from "@mui/material/SvgIcon";
import { Theme } from "@mui/material/styles";
import { SxProps } from "@mui/system";

// Shared components
import { SectionHeader, EmptyState } from "./shared";

// Icons for default actions
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import { UserProfileDTO } from "./types/profile.dto.types";

export interface ProfileSectionEditorProps {
  // Section identification
  sectionId: keyof UserProfileDTO; // Changed from string
  title: string;
  icon: React.ComponentType<SvgIconProps>; // MUI SvgIcon component

  // State management
  itemCount?: number; // Optional, as not all sections have countable items
  isExpanded: boolean;
  onToggleExpanded: (sectionId: keyof UserProfileDTO) => void; // Changed from string

  // Actions
  onAddNew?: () => void;
  onAiSync?: () => void;

  // State indicators
  isLoading?: boolean;
  error?: string | null;

  // Content
  children: React.ReactNode;

  // Customization for EmptyState
  emptyStateIcon?: React.ComponentType<SvgIconProps>;
  emptyStateMessage?: string;
  emptyStateSubMessage?: string;

  // Custom actions to be rendered in the header
  headerActions?: React.ReactNode;

  // To conditionally render content or a "coming soon" message
  isImplemented?: boolean;
  comingSoonMessage?: string;

  // Styling
  elevation?: number;
  sx?: SxProps<Theme>;
}

const ProfileSectionEditor: React.FC<ProfileSectionEditorProps> = ({
  sectionId,
  title,
  icon: IconComponent,
  itemCount = 0, // Default to 0 if not provided
  isExpanded,
  onToggleExpanded,
  onAddNew,
  onAiSync,
  isLoading = false,
  error = null,
  children,
  emptyStateIcon,
  emptyStateMessage,
  emptyStateSubMessage,
  headerActions,
  isImplemented = true,
  comingSoonMessage = "This section is coming soon. Stay tuned!",
  elevation = 1,
  sx = {},
}) => {
  const handleToggle = () => {
    onToggleExpanded(sectionId);
  };

  const defaultHeaderActions = (
    <>
      {onAddNew && isImplemented && (
        <Button
          variant="outlined"
          startIcon={<AddCircleOutlineIcon />}
          onClick={(e) => {
            e.stopPropagation(); // Prevent section toggle
            onAddNew();
          }}
          size="small"
          sx={{ mr: 1 }}
        >
          Add New
        </Button>
      )}
      {onAiSync && isImplemented && (
        <Button
          variant="outlined"
          color="secondary"
          startIcon={<AutorenewIcon />}
          onClick={(e) => {
            e.stopPropagation();
            onAiSync();
          }}
          size="small"
          sx={{ mr: 1 }}
        >
          AI Sync
        </Button>
      )}
    </>
  );

  return (
    <Paper
      elevation={elevation}
      sx={{
        borderRadius: 2,
        overflow: "hidden", // Important for Collapse animation
        transition: "box-shadow 0.3s ease-in-out",
        "&:hover": {
          boxShadow: elevation > 0 ? `0px 4px 12px rgba(0,0,0,0.1)` : "none", // Enhanced hover shadow
        },
        ...sx,
      }}
    >
      <SectionHeader
        icon={IconComponent}
        title={title}
        itemCount={itemCount}
        isExpanded={isExpanded}
        onToggle={handleToggle}
        isLoading={isLoading}
        error={error}
        actions={headerActions || defaultHeaderActions} // Use custom actions if provided
      />

      <Collapse in={isExpanded} timeout="auto" unmountOnExit>
        <Box sx={{ px: { xs: 2, md: 3 }, pb: { xs: 2, md: 3 } }}>
          {" "}
          {/* Responsive padding */}
          <Divider sx={{ mb: 2 }} />
          {isLoading && (
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                py: 4,
                gap: 2,
              }}
            >
              <CircularProgress size={24} />
              <Typography color="text.secondary">
                Loading {title.toLowerCase()}...
              </Typography>
            </Box>
          )}
          {!isLoading && error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5 }}>
              Error loading {title.toLowerCase()}: {error}
            </Alert>
          )}
          {!isLoading && !error && !isImplemented && (
            <EmptyState
              icon={IconComponent} // Use section icon for consistency
              title={title}
              subtitle={comingSoonMessage}
            />
          )}
          {!isLoading && !error && isImplemented && itemCount === 0 && (
            <EmptyState
              icon={emptyStateIcon || IconComponent}
              title={
                emptyStateMessage || `No ${title.toLowerCase()} added yet.`
              }
              subtitle={
                emptyStateSubMessage ||
                (onAddNew
                  ? `Click "Add New" to get started.`
                  : "This section is currently empty.")
              }
              action={
                onAddNew
                  ? {
                      label: "Add New",
                      onClick: (e) => {
                        e.stopPropagation();
                        onAddNew();
                      }, // Ensure stopPropagation
                      icon: AddCircleOutlineIcon,
                    }
                  : undefined
              }
            />
          )}
          {!isLoading && !error && isImplemented && itemCount > 0 && (
            <Box
              sx={
                {
                  // Optional: Add a subtle background for content area if needed
                  // backgroundColor: 'grey.50',
                  // borderRadius: 1.5,
                  // p: itemCount > 0 ? { xs: 1, md: 2 } : 0, // Padding only if there's content
                }
              }
            >
              {children}
            </Box>
          )}
        </Box>
      </Collapse>
    </Paper>
  );
};

export default ProfileSectionEditor;
