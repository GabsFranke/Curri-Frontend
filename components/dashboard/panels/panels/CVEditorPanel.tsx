"use client";

import React, { useCallback, useMemo } from "react";
import {
  Box,
  Typography,
  Switch,
  FormControlLabel,
  FormGroup,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Button,
  Alert,
  CircularProgress,
  useTheme,
  Tooltip,
  IconButton,
  Card,
  CardMedia,
  CardContent,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  Visibility as VisibilityIcon,
  Style as StyleIcon,
  SwapHoriz as SwapTemplateIcon,
  Refresh as RefreshIcon,
  Save as SaveIcon,
  Undo as UndoIcon,
  Redo as RedoIcon,
} from "@mui/icons-material";
import { borderRadius } from "@/styles/themeUtils";

// Types
import {
  Template,
  IStyleVariables,
  DEFAULT_SECTION_VISIBILITY,
} from "@/types/style.types";
import { CVEditorPanelProps } from "@/types/component.types";

// Components
import { StyleEditor } from "@/components/features/editor/StyleEditor";
import ResetDialog from "../dialogs/ResetDialog";
import TemplateDialog from "../dialogs/TemplateDialog";

// Configuration and utilities
import { CV_SECTIONS, type CVSectionConfig } from "@/config/cvSections";

// ==================== MEMOIZED SUB-COMPONENTS ====================

/**
 * Memoized section visibility switch to prevent unnecessary re-renders
 */
const SectionVisibilitySwitch = React.memo<{
  section: CVSectionConfig;
  checked: boolean;
  disabled: boolean;
  onChange: (key: string, checked: boolean) => void;
}>(({ section, checked, disabled, onChange }) => (
  <Tooltip
    key={section.key}
    title={
      section.required
        ? "This section is required and cannot be hidden"
        : section.description
    }
    placement="left"
  >
    <FormControlLabel
      control={
        <Switch
          checked={checked}
          onChange={(e) => onChange(section.key, e.target.checked)}
          disabled={disabled}
        />
      }
      label={
        <Box>
          <Typography variant="body2">
            {section.label}
            {section.required && " *"}
          </Typography>
          {!section.required && (
            <Typography variant="caption" color="textSecondary">
              {section.description}
            </Typography>
          )}
        </Box>
      }
      sx={{ mb: 1 }}
    />
  </Tooltip>
));

SectionVisibilitySwitch.displayName = "SectionVisibilitySwitch";

/**
 * CVEditorPanel component for CV-specific customizations
 */
const CVEditorPanel: React.FC<CVEditorPanelProps> = React.memo(
  ({
    cv,
    availableTemplates,
    sectionVisibility,
    effectiveStyles,
    isDirty: hasUnsavedChanges,
    isSaving: saving,
    error,
    canUndo,
    canRedo,
    onStyleChange,
    onSectionVisibilityChange,
    onSwitchTemplate,
    onResetToDefaults,
    onSave,
    onUndo,
    onRedo,
    className,
  }) => {
    useTheme();

    // UI state can remain local as it doesn't affect business logic
    const [showResetDialog, setShowResetDialog] = React.useState(false);
    const [showTemplateDialog, setShowTemplateDialog] = React.useState(false);
    const [selectedTemplate, setSelectedTemplate] = React.useState<
      string | null
    >(null);

    // Memoized current template
    const currentTemplate = useMemo(() => cv?.template, [cv?.template]);

    // Memoized combined styles - effectiveStyles already contains the complete merged result
    const combinedStyles = useMemo((): IStyleVariables => {
      // The `effectiveStyles` prop comes from the store's getEffectiveStyles selector
      // which already merges DEFAULT_STYLES + template + overrides, so we use it directly
      return effectiveStyles;
    }, [effectiveStyles]);
    
    // Extract template styles for section-specific resets
    const templateStyles = useMemo((): IStyleVariables | undefined => {
      return cv?.template?.style_variables as IStyleVariables;
    }, [cv?.template?.style_variables]);

    // Optimized section visibility handler
    const handleSectionVisibilityChange = useCallback(
      (sectionKey: string, visible: boolean) => {
        const currentVisibility =
          sectionVisibility || DEFAULT_SECTION_VISIBILITY;
        const newVisibility = {
          ...currentVisibility,
          [sectionKey]: visible,
        };
        onSectionVisibilityChange(newVisibility);
      },
      [sectionVisibility, onSectionVisibilityChange]
    );

    // Optimized style override handler that merges partial updates
    const handleStyleOverrideChange = useCallback(
      (partialOverrides: Partial<IStyleVariables>) => {
        // Pass the partial updates directly to the parent
        onStyleChange(partialOverrides);
      },
      [onStyleChange]
    );

    // Optimized reset handler
    const handleResetToDefaults = useCallback(() => {
      onResetToDefaults();
      setShowResetDialog(false);
    }, [onResetToDefaults]);

    // Optimized template selection handlers
    const handleTemplateSelect = useCallback((template: Template) => {
      setSelectedTemplate(template.id);
    }, []);

    const handleTemplateSwitch = useCallback(() => {
      if (selectedTemplate) {
        onSwitchTemplate(selectedTemplate);
        setShowTemplateDialog(false);
        setSelectedTemplate(null);
      }
    }, [selectedTemplate, onSwitchTemplate]);

    // Optimized save handler
    const handleSave = useCallback(async () => {
      // The onSave function (which calls the store's saveCV) already handles
      // errors and displays the snackbar. No need for a redundant try/catch here.
      await onSave();
    }, [onSave]);

    // Exit early if no CV is loaded
    if (!cv) {
      return (
        <Box
          className={className}
          sx={{
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Alert severity="info">No CV loaded in editor.</Alert>
        </Box>
      );
    }

    return (
      <Box
        className={className}
        sx={{ height: "100%", display: "flex", flexDirection: "column" }}
      >
        {/* Header */}
        <Box
          sx={{
            mb: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography variant="h6" color="primary">
            CV Editor
          </Typography>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            {/* Save status indicators */}
            {saving ? (
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 0.5, mr: 1 }}
              >
                <CircularProgress size={16} />
                <Typography variant="caption" color="textSecondary">
                  Saving...
                </Typography>
              </Box>
            ) : null}

            {/* Undo/Redo buttons */}
            <Tooltip title="Undo">
              <IconButton
                onClick={onUndo}
                disabled={!canUndo || saving}
                size="small"
              >
                <UndoIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Redo">
              <IconButton
                onClick={onRedo}
                disabled={!canRedo || saving}
                size="small"
              >
                <RedoIcon />
              </IconButton>
            </Tooltip>

            {/* Save button */}
            <Tooltip
              title={
                hasUnsavedChanges ? "Save changes to CV" : "No changes to save"
              }
            >
              <span>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={
                    saving ? <CircularProgress size={16} /> : <SaveIcon />
                  }
                  onClick={handleSave}
                  disabled={!hasUnsavedChanges || saving}
                  sx={{ mr: 1 }}
                >
                  {saving ? "Saving..." : "Save"}
                </Button>
              </span>
            </Tooltip>

            {/* Reset button */}
            <Tooltip title="Reset all overrides to template defaults">
              <IconButton
                onClick={() => setShowResetDialog(true)}
                disabled={saving}
                size="small"
              >
                <RefreshIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* Status Alerts */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Unsaved changes indicator */}
        {hasUnsavedChanges && !saving && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={handleSave}
                startIcon={<SaveIcon />}
              >
                Save Now
              </Button>
            }
          >
            You have unsaved changes. Remember to save your customizations.
          </Alert>
        )}

        <Box sx={{ flex: 1, overflowY: "auto" }}>
          {/* Section Visibility Controls */}
          <Accordion defaultExpanded sx={{ mb: 1 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <VisibilityIcon color="primary" />
                <Typography variant="subtitle1">Section Visibility</Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                Control which sections appear in your CV. Required sections
                cannot be hidden.
              </Typography>
              <FormGroup>
                {CV_SECTIONS.map((section) => (
                  <SectionVisibilitySwitch
                    key={section.key}
                    section={section}
                    checked={
                      (sectionVisibility || DEFAULT_SECTION_VISIBILITY)[
                        section.key
                      ] ?? true
                    }
                    disabled={section.required || saving}
                    onChange={handleSectionVisibilityChange}
                  />
                ))}
              </FormGroup>
            </AccordionDetails>
          </Accordion>

          {/* Template Switching */}
          <Accordion sx={{ mb: 1 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <SwapTemplateIcon color="secondary" />
                <Typography variant="subtitle1">Template Selection</Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <Box sx={{ mb: 2 }}>
                <Typography
                  variant="body2"
                  color="textSecondary"
                  sx={{ mb: 1 }}
                >
                  Current Template: {currentTemplate?.name || "Unknown"}
                </Typography>
                {currentTemplate && (
                  <Card sx={{ maxWidth: 200, mb: 2 }}>
                    <CardMedia
                      component="img"
                      height="100"
                      image={
                        currentTemplate.preview_image_url ||
                        "/api/placeholder/200/150"
                      }
                      alt={currentTemplate.name}
                      sx={{ borderRadius: borderRadius.small }}
                    />
                    <CardContent sx={{ py: 1 }}>
                      <Typography variant="caption">
                        {currentTemplate.description ||
                          "No description available"}
                      </Typography>
                    </CardContent>
                  </Card>
                )}
                <Button
                  variant="outlined"
                  startIcon={<SwapTemplateIcon />}
                  onClick={() => setShowTemplateDialog(true)}
                  disabled={saving}
                >
                  Switch Template
                </Button>
              </Box>
            </AccordionDetails>
          </Accordion>

          {/* Style Overrides */}
          <Accordion defaultExpanded sx={{ mb: 1 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <StyleIcon color="info" />
                <Typography variant="subtitle1">Style Customization</Typography>
                {saving && (
                  <Typography
                    variant="caption"
                    color="info.main"
                    sx={{ ml: 1 }}
                  >
                    (Saving...)
                  </Typography>
                )}
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                Customize the visual appearance of your CV. These overrides will
                be applied on top of the base template styles.
              </Typography>

              <StyleEditor
                styles={combinedStyles}
                templateStyles={templateStyles}
                onChange={handleStyleOverrideChange}
                context="cv"
                disabled={saving}
                title="CV Style Overrides"
                onReset={() => setShowResetDialog(true)}
                debounceMs={50} // Shorter debounce for more responsive feel
              />
            </AccordionDetails>
          </Accordion>
        </Box>

        {/* Dialogs */}
        <ResetDialog
          open={showResetDialog}
          onClose={() => setShowResetDialog(false)}
          onConfirm={handleResetToDefaults}
        />

        <TemplateDialog
          open={showTemplateDialog}
          availableTemplates={availableTemplates}
          selectedTemplate={selectedTemplate}
          currentTemplateId={cv?.template_id}
          onClose={() => setShowTemplateDialog(false)}
          onTemplateSelect={handleTemplateSelect}
          onConfirmSwitch={handleTemplateSwitch}
        />
      </Box>
    );
  }
);

CVEditorPanel.displayName = "CVEditorPanel";

export default CVEditorPanel;
