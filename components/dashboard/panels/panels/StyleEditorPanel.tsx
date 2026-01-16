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
  Tooltip,
  IconButton,
  TextField,
  Chip,
  Stack,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  Visibility as VisibilityIcon,
  Style as StyleIcon,
  Refresh as RefreshIcon,
  Save as SaveIcon,
  Undo as UndoIcon,
  Redo as RedoIcon,
  Info as InfoIcon,
} from "@mui/icons-material";
import { formatDistanceToNow } from "date-fns";

// Types
import {
  Template,
  StyleVariables,
  DEFAULT_SECTION_VISIBILITY,
  CVSectionVisibility,
  TemplateStyle,
} from "@/types/style.types";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

// Components
import { StyleEditor } from "@/components/dashboard/editor/StyleEditor";
import ResetDialog from "../dialogs/ResetDialog";
import TemplateDialog from "../dialogs/TemplateDialog";
import StyleSelect from "@/components/dashboard/template-management/StyleSelect";

// Configuration and utilities
import { CV_SECTIONS, type CVSectionConfig } from "@/config/cvSections";

// ==================== PROP TYPES ====================

export interface StyleEditorPanelProps {
  // Data
  document: CvWithTemplate | Template | null;
  documentType: "cv" | "template";
  availableTemplates?: Template[];
  styles?: TemplateStyle[];

  // State
  isDirty: boolean;
  isSaving: boolean;
  lastSaved: Date | null;
  error?: string | null;

  // History state
  canUndo: boolean;
  canRedo: boolean;

  // Actions
  onUpdateStyles: (styles: Partial<StyleVariables>) => void;
  onUpdateMeta?: (meta: Partial<Omit<Template, "style_variables">>) => void;
  onSectionVisibilityChange?: (visibility: CVSectionVisibility) => void;
  onSwitchTemplate?: (template: Template) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => Promise<void>;
  onReset?: () => void;

  // Optional props
  className?: string;
}

// ==================== MEMOIZED SUB-COMPONENTS ====================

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

// ==================== MAIN COMPONENT ====================

const StyleEditorPanel: React.FC<StyleEditorPanelProps> = React.memo(
  ({
    document,
    documentType,
    availableTemplates = [],
    styles = [],
    isDirty,
    isSaving,
    lastSaved,
    error,
    canUndo,
    canRedo,
    onUpdateStyles,
    onUpdateMeta,
    onSectionVisibilityChange,
    onSwitchTemplate,
    onUndo,
    onRedo,
    onSave,
    onReset,
    className,
  }) => {
    // UI state
    const [showResetDialog, setShowResetDialog] = React.useState(false);
    const [showTemplateDialog, setShowTemplateDialog] = React.useState(false);
    const [selectedTemplate, setSelectedTemplate] =
      React.useState<Template | null>(null);

    // ==================== HANDLERS ====================

    const handleSave = useCallback(async () => {
      await onSave();
    }, [onSave]);

    const handleMetaChange = useCallback(
      (field: string, value: unknown) => {
        if (onUpdateMeta) {
          onUpdateMeta({ [field]: value } as Partial<
            Omit<Template, "style_variables">
          >);
        }
      },
      [onUpdateMeta]
    );

    const handleSectionVisibilityChange = useCallback(
      (sectionKey: string, visible: boolean) => {
        if (documentType === "cv" && onSectionVisibilityChange) {
          const cv = document as CvWithTemplate;
          const currentVisibility =
            cv.section_visibility || DEFAULT_SECTION_VISIBILITY;
          const newVisibility = {
            ...currentVisibility,
            [sectionKey]: visible,
          };
          onSectionVisibilityChange(newVisibility);
        }
      },
      [document, documentType, onSectionVisibilityChange]
    );

    const handleTemplateSelect = useCallback((template: Template) => {
      setSelectedTemplate(template);
    }, []);

    const handleTemplateSwitch = useCallback(() => {
      if (selectedTemplate && onSwitchTemplate) {
        onSwitchTemplate(selectedTemplate);
        setShowTemplateDialog(false);
        setSelectedTemplate(null);
      }
    }, [selectedTemplate, onSwitchTemplate]);

    // ==================== MEMOIZED VALUES ====================

    const lastSavedText = useMemo(() => {
      if (!lastSaved) return "Never saved";
      return `Saved ${formatDistanceToNow(lastSaved, { addSuffix: true })}`;
    }, [lastSaved]);

    const effectiveStyles = useMemo(() => {
      if (!document) return {} as StyleVariables;
      if (documentType === "template") {
        return (document as Template).style_variables;
      }
      const cv = document as CvWithTemplate;
      return {
        ...(cv.template?.style_variables || {}),
        ...(cv.style_overrides || {}),
      } as StyleVariables;
    }, [document, documentType]);

    // ==================== RENDER ====================

    if (!document) {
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
          <Alert severity="info">No document selected.</Alert>
        </Box>
      );
    }

    const isPublic = "is_public" in document && document.is_public;

    return (
      <Box
        className={className}
        sx={{ height: "100%", display: "flex", flexDirection: "column" }}
      >
        {/* Header */}
        <Box
          sx={{
            p: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
            {/* Undo/Redo buttons */}
            <Tooltip title="Undo">
              <span>
                <IconButton
                  onClick={onUndo}
                  disabled={!canUndo || isSaving}
                  size="small"
                  aria-label="Undo last change"
                >
                  <UndoIcon />
                </IconButton>
              </span>
            </Tooltip>

            <Tooltip title="Redo">
              <span>
                <IconButton
                  onClick={onRedo}
                  disabled={!canRedo || isSaving}
                  size="small"
                  aria-label="Redo last change"
                >
                  <RedoIcon />
                </IconButton>
              </span>
            </Tooltip>

            {/* Reset button */}
            {onReset && (
              <Tooltip
                title={
                  isPublic
                    ? "Cannot reset public templates"
                    : "Reset to defaults"
                }
              >
                <span>
                  <IconButton
                    onClick={() => setShowResetDialog(true)}
                    disabled={isSaving || isPublic}
                    size="small"
                    aria-label="Reset"
                  >
                    <RefreshIcon />
                  </IconButton>
                </span>
              </Tooltip>
            )}
          </Box>

          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <Typography variant="caption" color="text.secondary">
              {lastSavedText}
            </Typography>

            {/* Save button */}
            <Tooltip
              title={
                isPublic
                  ? "Cannot save public templates"
                  : isDirty
                  ? "Save changes"
                  : "No changes to save"
              }
            >
              <span>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={
                    isSaving ? (
                      <CircularProgress size={16} color="secondary" />
                    ) : (
                      <SaveIcon />
                    )
                  }
                  onClick={handleSave}
                  disabled={!isDirty || isSaving || isPublic}
                  aria-label="Save"
                >
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </span>
            </Tooltip>
          </Box>
        </Box>

        {/* Status Alerts */}
        {isPublic && (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography variant="body2">
              <strong>This is a public template.</strong> You cannot edit or
              delete public templates. Use the &quot;Duplicate&quot; button to
              create your own editable copy.
            </Typography>
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Scrollable content */}
        <Box sx={{ flex: 1, overflowY: "auto" }}>
          {documentType === "template" && onUpdateMeta && (
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <InfoIcon color="primary" />
                  <Typography variant="subtitle1">
                    Template Information
                  </Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={2}>
                  <TextField
                    label="Template Name"
                    value={(document as Template).name || ""}
                    onChange={(e) => handleMetaChange("name", e.target.value)}
                    disabled={isSaving || isPublic}
                    fullWidth
                    required
                    helperText={
                      isPublic
                        ? "Public templates cannot be renamed"
                        : "A descriptive name for this template"
                    }
                    aria-label="Template name"
                  />
                  <TextField
                    label="Description"
                    value={(document as Template).description || ""}
                    onChange={(e) =>
                      handleMetaChange("description", e.target.value)
                    }
                    disabled={isSaving || isPublic}
                    fullWidth
                    multiline
                    rows={2}
                    helperText={
                      isPublic
                        ? "Public template descriptions are read-only"
                        : "Describe what this template is best suited for"
                    }
                    aria-label="Template description"
                  />
                  <StyleSelect
                    styles={styles}
                    selectedStyles={(document as Template).styleIds || []}
                    onChange={(e) =>
                      handleMetaChange("styleIds", e.target.value)
                    }
                    disabled={isSaving || isPublic}
                  />
                  <Stack direction="row" spacing={1}>
                    <Chip
                      label={isPublic ? "Public" : "Private"}
                      color={isPublic ? "success" : "primary"}
                      size="small"
                    />
                  </Stack>
                </Stack>
              </AccordionDetails>
            </Accordion>
          )}

          {documentType === "cv" && (
            <Accordion defaultExpanded sx={{ mb: 1 }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <VisibilityIcon color="primary" />
                  <Typography variant="subtitle1">
                    Section Visibility
                  </Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography
                  variant="body2"
                  color="textSecondary"
                  sx={{ mb: 2 }}
                >
                  Control which sections appear in your CV. Required sections
                  cannot be hidden.
                </Typography>
                <FormGroup>
                  {CV_SECTIONS.map((section) => (
                    <SectionVisibilitySwitch
                      key={section.key}
                      section={section}
                      checked={
                        ((document as CvWithTemplate).section_visibility ||
                          DEFAULT_SECTION_VISIBILITY)[section.key] ?? true
                      }
                      disabled={section.required || isSaving}
                      onChange={handleSectionVisibilityChange}
                    />
                  ))}
                </FormGroup>
              </AccordionDetails>
            </Accordion>
          )}

          {/* Style Editor */}
          <Accordion defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <StyleIcon color="info" />
                <Typography variant="subtitle1">
                  {documentType === "cv"
                    ? "Style Customization"
                    : "Style Variables"}
                </Typography>
                {isSaving && (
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
              <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                {documentType === "cv"
                  ? "Customize the visual appearance of your CV. These overrides will be applied on top of the base template styles."
                  : "Modify these variables for fine-grained control over the template's visual appearance."}
              </Typography>

              {isPublic ? (
                <Alert severity="info" sx={{ mb: 2 }}>
                  <Typography variant="body2">
                    Public templates cannot be edited. You can duplicate this
                    template to create your own editable version.
                  </Typography>
                </Alert>
              ) : null}

              <StyleEditor
                styles={effectiveStyles}
                onChange={onUpdateStyles}
                context={documentType}
                disabled={isSaving || isPublic}
                title={
                  documentType === "cv"
                    ? "CV Style Overrides"
                    : "Template Style Variables"
                }
                debounceMs={documentType === "cv" ? 50 : 150}
              />
            </AccordionDetails>
          </Accordion>
        </Box>

        {/* Dialogs */}
        <ResetDialog
          open={showResetDialog}
          onClose={() => setShowResetDialog(false)}
          onConfirm={() => {
            if (onReset) onReset();
            setShowResetDialog(false);
          }}
        />

        {documentType === "cv" && (
          <TemplateDialog
            open={showTemplateDialog}
            availableTemplates={availableTemplates}
            selectedTemplate={selectedTemplate}
            currentTemplateId={(document as CvWithTemplate)?.template_id}
            onClose={() => setShowTemplateDialog(false)}
            onTemplateSelect={handleTemplateSelect}
            onConfirmSwitch={handleTemplateSwitch}
          />
        )}
      </Box>
    );
  }
);

StyleEditorPanel.displayName = "StyleEditorPanel";

export default StyleEditorPanel;
