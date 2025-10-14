"use client";

import React from "react";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { SvgIconProps } from "@mui/material/SvgIcon";
import { useTheme, Theme } from "@mui/material/styles";
import { SxProps } from "@mui/system";

// Shared components
import { SectionHeader, EmptyState } from "../../dashboard/profile/shared";

// Icons for default actions
import AutorenewIcon from "@mui/icons-material/Autorenew";
import { UserProfileDTO } from "../../dashboard/profile/types/profile.dto.types";

// Theme utilities
import { shadows, getColorWithOpacity, transitions } from "@/styles/themeUtils";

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
  onDiscard?: () => void;
  onSave?: () => void;

  // State indicators
  isLoading?: boolean;
  error?: string | null;
  hasActiveSuggestions?: boolean;

  // Content
  children: React.ReactNode;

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
  onDiscard,
  onSave,
  isLoading = false,
  error = null,
  hasActiveSuggestions = false,
  children,
  headerActions,
  isImplemented = true,
  comingSoonMessage = "This section is coming soon. Stay tuned!",
  elevation = 1,
  sx = {},
}) => {
  const theme = useTheme();
  const handleToggle = () => {
    onToggleExpanded(sectionId);
  };

  const defaultHeaderActions = (
    <>
      {/* "Add New" button is now handled by SectionHeader via onAdd prop */}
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
    <>
      <Box
        sx={{
          mt: "0px !important",
          border: "1px solid transparent", // Default border
          transition: transitions.default,
          "&:hover": {
            boxShadow: elevation > 0 ? shadows.cardHover(theme) : "none",
          },
          ...(hasActiveSuggestions && {
            borderColor: "warning.main",
            backgroundColor: getColorWithOpacity(
              theme,
              "warning.main",
              theme.palette.mode === "dark" ? 0.08 : 0.12
            ),
          }),
          ...sx,
        }}
      >
        <SectionHeader
          icon={IconComponent}
          title={title}
          itemCount={itemCount}
          isExpanded={isExpanded}
          onToggle={handleToggle}
          onAdd={onAddNew} // Pass onAddNew to SectionHeader's onAdd prop
          isLoading={isLoading}
          error={error}
          actions={headerActions || defaultHeaderActions} // Use custom actions if provided
          onDiscard={onDiscard}
          onSave={onSave}
          hasActiveSuggestions={hasActiveSuggestions}
        />
        <Divider />
        <Collapse in={isExpanded} timeout="auto">
          <Box>
            {/* Responsive padding */}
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
              <Alert
                severity="error"
                sx={{
                  mb: 2,
                  borderRadius: theme.shape.borderRadius,
                  backgroundColor: "background.paper",
                }}
              >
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
            {!isLoading && !error && isImplemented && (
              <Box
                sx={
                  {
                    // Optional: Add a subtle background for content area if needed
                    // backgroundColor: 'grey.50',
                    // borderRadius: theme.shape.borderRadius,
                    // p: itemCount > 0 ? { xs: 1, md: 2 } : 0, // Padding only if there's content
                  }
                }
              >
                {children}
              </Box>
            )}
          </Box>
          <Divider />
        </Collapse>
      </Box>
    </>
  );
};

export default ProfileSectionEditor;
