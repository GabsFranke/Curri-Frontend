/**
 * Template Editor Panel - Presentational Component
 *
 * A focused panel for editing template metadata and styles. This component
 * receives all data and actions as props, making it a pure presentational
 * component that's easy to test and reason about.
 */

"use client";

import React, { useCallback, useMemo } from "react";
import {
  Box,
  Typography,
  Switch,
  FormControlLabel,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Button,
  Alert,
  CircularProgress,
  Tooltip,
  IconButton,
  Paper,
  Chip,
  Stack,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  Style as StyleIcon,
  Save as SaveIcon,
  Undo as UndoIcon,
  Redo as RedoIcon,
  Refresh as RefreshIcon,
  Info as InfoIcon,
} from "@mui/icons-material";
import { formatDistanceToNow } from "date-fns";

// Types
import {
  Template,
  IStyleVariables,
  TemplateCategory,
  SubscriptionTier,
} from "@/types/style.types";

// Components
import { StyleEditor } from "@/components/features/editor/StyleEditor";

// ==================== PROP TYPES ====================

export interface TemplateEditorPanelProps {
  // Data
  template: Template;
  categories?: TemplateCategory[];

  // State
  isDirty: boolean;
  isSaving: boolean;
  lastSaved: Date | null;
  error?: string | null;

  // History state
  canUndo: boolean;
  canRedo: boolean;

  // Actions
  onUpdateStyles: (styles: Partial<IStyleVariables>) => void;
  onUpdateMeta: (meta: Partial<Omit<Template, "style_variables">>) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => Promise<void>;
  onReset?: () => void;

  // Optional props
  className?: string;
}

// ==================== CONSTANTS ====================

const SUBSCRIPTION_TIERS: {
  value: SubscriptionTier;
  label: string;
  description: string;
}[] = [
  { value: "FREE", label: "Free", description: "Available to all users" },
  {
    value: "BASIC",
    label: "Basic",
    description: "Requires Basic subscription",
  },
  {
    value: "STANDARD",
    label: "Standard",
    description: "Requires Standard subscription",
  },
  {
    value: "PREMIUM",
    label: "Premium",
    description: "Requires Premium subscription",
  },
];

// ==================== MAIN COMPONENT ====================

const TemplateEditorPanel: React.FC<TemplateEditorPanelProps> = React.memo(
  ({
    template,
    categories = [],
    isDirty,
    isSaving,
    lastSaved,
    error,
    canUndo,
    canRedo,
    onUpdateStyles,
    onUpdateMeta,
    onUndo,
    onRedo,
    onSave,
    onReset,
    className,
  }) => {
    // ==================== HANDLERS ====================

    const handleMetaChange = useCallback(
      (field: string, value: unknown) => {
        onUpdateMeta({ [field]: value } as Partial<
          Omit<Template, "style_variables">
        >);
      },
      [onUpdateMeta]
    );

    const handleSave = useCallback(async () => {
      try {
        await onSave();
      } catch (error) {
        // Error handling is managed by the store/hook
        console.error("Save failed:", error);
      }
    }, [onSave]);

    // ==================== MEMOIZED VALUES ====================

    const lastSavedText = useMemo(() => {
      if (!lastSaved) return "Never saved";
      return `Saved ${formatDistanceToNow(lastSaved, { addSuffix: true })}`;
    }, [lastSaved]);

    const currentTier = useMemo(() => {
      return SUBSCRIPTION_TIERS.find(
        (tier) => tier.value === template.required_tier
      );
    }, [template.required_tier]);

    const currentCategory = useMemo(() => {
      return categories.find((cat) => cat.id === template.categoryId);
    }, [categories, template.categoryId]);

    // ==================== RENDER ====================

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
          <Box>
            <Typography variant="h6" color="primary">
              Template Editor
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {lastSavedText}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            {/* Save status indicators */}
            {isSaving && (
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 0.5, mr: 1 }}
              >
                <CircularProgress size={16} />
                <Typography variant="caption" color="text.secondary">
                  Saving...
                </Typography>
              </Box>
            )}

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

            {/* Save button */}
            <Tooltip
              title={isDirty ? "Save template changes" : "No changes to save"}
            >
              <span>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={
                    isSaving ? <CircularProgress size={16} /> : <SaveIcon />
                  }
                  onClick={handleSave}
                  disabled={!isDirty || isSaving}
                  sx={{ mr: 1 }}
                  aria-label="Save template"
                >
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </span>
            </Tooltip>

            {/* Reset button */}
            {onReset && (
              <Tooltip title="Reset template to original state">
                <span>
                  <IconButton
                    onClick={onReset}
                    disabled={isSaving}
                    size="small"
                    aria-label="Reset template"
                  >
                    <RefreshIcon />
                  </IconButton>
                </span>
              </Tooltip>
            )}
          </Box>
        </Box>

        {/* Status Alerts */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Unsaved changes indicator */}
        {isDirty && !isSaving && (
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
            You have unsaved changes. Remember to save your template.
          </Alert>
        )}

        {/* Scrollable content */}
        <Box sx={{ flex: 1, overflowY: "auto" }}>
          {/* Template Metadata */}
          <Accordion defaultExpanded sx={{ mb: 1 }}>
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
                {/* Template Name */}
                <TextField
                  label="Template Name"
                  value={template.name || ""}
                  onChange={(e) => handleMetaChange("name", e.target.value)}
                  disabled={isSaving}
                  fullWidth
                  required
                  helperText="A descriptive name for this template"
                  aria-label="Template name"
                />

                {/* Description */}
                <TextField
                  label="Description"
                  value={template.description || ""}
                  onChange={(e) =>
                    handleMetaChange("description", e.target.value)
                  }
                  disabled={isSaving}
                  fullWidth
                  multiline
                  rows={2}
                  helperText="Describe what this template is best suited for"
                  aria-label="Template description"
                />

                {/* Category */}
                <FormControl fullWidth>
                  <InputLabel id="category-select-label">Category</InputLabel>
                  <Select
                    labelId="category-select-label"
                    label="Category"
                    value={template.categoryId || ""}
                    onChange={(e) =>
                      handleMetaChange("categoryId", e.target.value)
                    }
                    disabled={isSaving}
                    aria-label="Template category"
                  >
                    <MenuItem value="">
                      <em>No Category</em>
                    </MenuItem>
                    {categories.map((category) => (
                      <MenuItem key={category.id} value={category.id}>
                        {category.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {/* Required Tier */}
                <FormControl fullWidth>
                  <InputLabel id="tier-select-label">
                    Required Subscription
                  </InputLabel>
                  <Select
                    labelId="tier-select-label"
                    label="Required Subscription"
                    value={template.required_tier}
                    onChange={(e) =>
                      handleMetaChange("required_tier", e.target.value)
                    }
                    disabled={isSaving}
                    aria-label="Required subscription tier"
                  >
                    {SUBSCRIPTION_TIERS.map((tier) => (
                      <MenuItem key={tier.value} value={tier.value}>
                        <Box
                          sx={{ display: "flex", alignItems: "center", gap: 1 }}
                        >
                          <Typography>{tier.label}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            - {tier.description}
                          </Typography>
                        </Box>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {/* Public Template Switch */}
                <FormControlLabel
                  control={
                    <Switch
                      checked={template.is_public}
                      onChange={(e) =>
                        handleMetaChange("is_public", e.target.checked)
                      }
                      disabled={isSaving}
                      aria-label="Make template public"
                    />
                  }
                  label={
                    <Box>
                      <Typography variant="body2">Public Template</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Allow other users to use this template
                      </Typography>
                    </Box>
                  }
                />

                {/* Status Information */}
                <Paper sx={{ p: 2, bgcolor: "grey.50" }}>
                  <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                    <Chip
                      label={currentTier?.label || "Unknown"}
                      color="primary"
                      size="small"
                    />
                    {currentCategory && (
                      <Chip
                        label={currentCategory.name}
                        variant="outlined"
                        size="small"
                      />
                    )}
                    <Chip
                      label={template.is_public ? "Public" : "Private"}
                      color={template.is_public ? "success" : "default"}
                      size="small"
                    />
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    Template ID: {template.id}
                  </Typography>
                </Paper>
              </Stack>
            </AccordionDetails>
          </Accordion>

          {/* Style Editor */}
          <Accordion defaultExpanded sx={{ mb: 1 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <StyleIcon color="info" />
                <Typography variant="subtitle1">Style Variables</Typography>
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
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Define the visual styling for this template. These variables
                will be used to generate the template&apos;s appearance and can
                be overridden by individual CVs.
              </Typography>

              <StyleEditor
                styles={template.style_variables}
                onChange={onUpdateStyles}
                context="template"
                disabled={isSaving}
                title="Template Style Variables"
                debounceMs={150} // Slightly longer debounce for template editing
              />
            </AccordionDetails>
          </Accordion>
        </Box>
      </Box>
    );
  }
);

TemplateEditorPanel.displayName = "TemplateEditorPanel";

export default TemplateEditorPanel;
