"use client";

import React, { useState, useCallback, useMemo } from "react";
import {
  Box,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Button,
  IconButton,
  Tooltip,
  Paper,
  Stack,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  useTheme,
  Grid,
  Snackbar,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  Refresh as RefreshIcon,
  AutoAwesome as PresetIcon,
  Accessibility as AccessibilityIcon,
  Save as SaveIcon,
  Undo as UndoIcon,
} from "@mui/icons-material";
import {
  IStyleVariables,
  EditorContext,
  DEFAULT_STYLE_VARIABLES,
} from "@/types/style.types";
import { StyleEditor } from "./StyleEditor";
import {
  STYLE_PRESETS,
  useDebouncedStyleChange,
  checkAccessibility,
} from "./styleUtils";

/**
 * Props for the EnhancedStyleEditor component
 */
interface EnhancedStyleEditorProps {
  /** Current style variables */
  styles: IStyleVariables;
  /** Callback when styles change (debounced) */
  onChange: (styles: Partial<IStyleVariables>) => void;
  /** Editor context (template or cv editing) */
  context: EditorContext;
  /** Whether the editor is disabled */
  disabled?: boolean;
  /** Callback for saving changes */
  onSave?: () => Promise<void>;
  /** Whether there are unsaved changes */
  isDirty?: boolean;
  /** Custom title for the editor */
  title?: string;
  /** Show preset selection */
  showPresets?: boolean;
  /** Show accessibility checking */
  showAccessibilityCheck?: boolean;
  /** Show undo/redo functionality */
  showUndoRedo?: boolean;
}

/**
 * Enhanced StyleEditor with presets, debouncing, and advanced features
 */
export const EnhancedStyleEditor: React.FC<EnhancedStyleEditorProps> = ({
  styles,
  onChange,
  context,
  disabled = false,
  onSave,
  isDirty = false,
  title,
  showPresets = true,
  showAccessibilityCheck = true,
  showUndoRedo = true,
}) => {
  const theme = useTheme();

  // Local state
  const [presetDialogOpen, setPresetDialogOpen] = useState(false);
  const [accessibilityResults, setAccessibilityResults] = useState<{
    textOnPrimary: ReturnType<typeof checkAccessibility>;
    textOnSecondary: ReturnType<typeof checkAccessibility>;
  } | null>(null);
  const [undoStack, setUndoStack] = useState<IStyleVariables[]>([]);
  const [redoStack, setRedoStack] = useState<IStyleVariables[]>([]);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [saving, setSaving] = useState(false);

  // Debounced onChange to prevent excessive API calls
  const debouncedOnChange = useDebouncedStyleChange(onChange, 300);

  // Handle style changes with undo support
  const handleStyleChange = useCallback(
    (updates: Partial<IStyleVariables>) => {
      if (showUndoRedo) {
        setUndoStack((prev) => [...prev, styles]);
        setRedoStack([]); // Clear redo stack on new changes
      }

      debouncedOnChange(updates);
    },
    [debouncedOnChange, showUndoRedo, styles]
  );

  // Apply preset
  const handleApplyPreset = useCallback(
    (presetKey: string) => {
      const preset = STYLE_PRESETS[presetKey];
      if (preset) {
        handleStyleChange(preset.styles);
        setSnackbarMessage(`Applied "${preset.name}" preset`);
        setSnackbarOpen(true);
        setPresetDialogOpen(false);
      }
    },
    [handleStyleChange]
  );

  // Reset to defaults
  const handleReset = useCallback(() => {
    handleStyleChange(DEFAULT_STYLE_VARIABLES);
    setSnackbarMessage("Reset to default styles");
    setSnackbarOpen(true);
  }, [handleStyleChange]);

  // Undo/Redo functionality
  const handleUndo = useCallback(() => {
    if (undoStack.length > 0) {
      const previousState = undoStack[undoStack.length - 1];
      setUndoStack((prev) => prev.slice(0, -1));
      setRedoStack((prev) => [...prev, styles]);
      debouncedOnChange(previousState);
      setSnackbarMessage("Undid last change");
      setSnackbarOpen(true);
    }
  }, [undoStack, styles, debouncedOnChange]);

  const handleRedo = useCallback(() => {
    if (redoStack.length > 0) {
      const nextState = redoStack[redoStack.length - 1];
      setRedoStack((prev) => prev.slice(0, -1));
      setUndoStack((prev) => [...prev, styles]);
      debouncedOnChange(nextState);
      setSnackbarMessage("Redid last change");
      setSnackbarOpen(true);
    }
  }, [redoStack, styles, debouncedOnChange]);

  // Check accessibility
  const checkStyleAccessibility = useCallback(() => {
    const textOnPrimary = checkAccessibility(
      styles.colors.text.primary,
      styles.colors.background.primary
    );
    const textOnSecondary = checkAccessibility(
      styles.colors.text.secondary,
      styles.colors.background.secondary
    );

    setAccessibilityResults({ textOnPrimary, textOnSecondary });
  }, [styles.colors]);

  // Handle save
  const handleSave = useCallback(async () => {
    if (onSave) {
      setSaving(true);
      try {
        await onSave();
        setSnackbarMessage("Changes saved successfully");
        setSnackbarOpen(true);
      } catch (_) {
        setSnackbarMessage("Failed to save changes");
        setSnackbarOpen(true);
      } finally {
        setSaving(false);
      }
    }
  }, [onSave]);

  // Auto-check accessibility when colors change
  React.useEffect(() => {
    if (showAccessibilityCheck) {
      checkStyleAccessibility();
    }
  }, [checkStyleAccessibility, showAccessibilityCheck]);

  // Preset options for select
  const presetOptions = useMemo(
    () =>
      Object.entries(STYLE_PRESETS).map(([key, preset]) => ({
        key,
        ...preset,
      })),
    []
  );

  return (
    <Box sx={{ width: "100%" }}>
      {/* Header with Actions */}
      <Box sx={{ mb: 2 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 2,
          }}
        >
          <Typography variant="h6" color="primary">
            {title ||
              `${context === "template" ? "Template" : "CV"} Style Editor`}
          </Typography>
          <Box sx={{ display: "flex", gap: 1 }}>
            {showUndoRedo && (
              <>
                <Tooltip title="Undo last change">
                  <span>
                    <IconButton
                      onClick={handleUndo}
                      disabled={disabled || undoStack.length === 0}
                      size="small"
                    >
                      <UndoIcon />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Redo last change">
                  <span>
                    <IconButton
                      onClick={handleRedo}
                      disabled={disabled || redoStack.length === 0}
                      size="small"
                    >
                      <UndoIcon sx={{ transform: "scaleX(-1)" }} />
                    </IconButton>
                  </span>
                </Tooltip>
              </>
            )}
            {onSave && (
              <Tooltip title="Save changes">
                <span>
                  <IconButton
                    onClick={handleSave}
                    disabled={disabled || !isDirty || saving}
                    size="small"
                    color={isDirty ? "primary" : "default"}
                  >
                    <SaveIcon />
                  </IconButton>
                </span>
              </Tooltip>
            )}
          </Box>
        </Box>

        {/* Action Buttons */}
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {showPresets && (
            <Button
              startIcon={<PresetIcon />}
              onClick={() => setPresetDialogOpen(true)}
              disabled={disabled}
              size="small"
              variant="outlined"
            >
              Apply Preset
            </Button>
          )}

          <Button
            startIcon={<RefreshIcon />}
            onClick={handleReset}
            disabled={disabled}
            size="small"
            variant="outlined"
            color="secondary"
          >
            Reset to Defaults
          </Button>

          {showAccessibilityCheck && (
            <Button
              startIcon={<AccessibilityIcon />}
              onClick={checkStyleAccessibility}
              disabled={disabled}
              size="small"
              variant="outlined"
              color="info"
            >
              Check Accessibility
            </Button>
          )}
        </Stack>

        {/* Dirty State Indicator */}
        {isDirty && (
          <Box sx={{ mt: 1 }}>
            <Chip
              label="Unsaved changes"
              size="small"
              color="warning"
              variant="outlined"
            />
          </Box>
        )}
      </Box>

      {/* Accessibility Results */}
      {showAccessibilityCheck && accessibilityResults && (
        <Box sx={{ mb: 2 }}>
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <AccessibilityIcon color="info" />
                <Typography variant="subtitle1">Accessibility Check</Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={2}>
                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    Text on Primary Background
                  </Typography>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 2,
                      mb: 1,
                    }}
                  >
                    <Chip
                      label={`Ratio: ${accessibilityResults.textOnPrimary.ratio.toFixed(
                        2
                      )}:1`}
                      color={
                        accessibilityResults.textOnPrimary.aaa
                          ? "success"
                          : accessibilityResults.textOnPrimary.aa
                          ? "warning"
                          : "error"
                      }
                      size="small"
                    />
                    <Chip
                      label={
                        accessibilityResults.textOnPrimary.aa
                          ? "WCAG AA ✓"
                          : "WCAG AA ✗"
                      }
                      color={
                        accessibilityResults.textOnPrimary.aa
                          ? "success"
                          : "error"
                      }
                      size="small"
                      variant="outlined"
                    />
                    <Chip
                      label={
                        accessibilityResults.textOnPrimary.aaa
                          ? "WCAG AAA ✓"
                          : "WCAG AAA ✗"
                      }
                      color={
                        accessibilityResults.textOnPrimary.aaa
                          ? "success"
                          : "default"
                      }
                      size="small"
                      variant="outlined"
                    />
                  </Box>
                  {accessibilityResults.textOnPrimary.recommendation && (
                    <Typography variant="body2" color="text.secondary">
                      {accessibilityResults.textOnPrimary.recommendation}
                    </Typography>
                  )}
                </Paper>

                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    Secondary Text on Secondary Background
                  </Typography>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 2,
                      mb: 1,
                    }}
                  >
                    <Chip
                      label={`Ratio: ${accessibilityResults.textOnSecondary.ratio.toFixed(
                        2
                      )}:1`}
                      color={
                        accessibilityResults.textOnSecondary.aaa
                          ? "success"
                          : accessibilityResults.textOnSecondary.aa
                          ? "warning"
                          : "error"
                      }
                      size="small"
                    />
                    <Chip
                      label={
                        accessibilityResults.textOnSecondary.aa
                          ? "WCAG AA ✓"
                          : "WCAG AA ✗"
                      }
                      color={
                        accessibilityResults.textOnSecondary.aa
                          ? "success"
                          : "error"
                      }
                      size="small"
                      variant="outlined"
                    />
                    <Chip
                      label={
                        accessibilityResults.textOnSecondary.aaa
                          ? "WCAG AAA ✓"
                          : "WCAG AAA ✗"
                      }
                      color={
                        accessibilityResults.textOnSecondary.aaa
                          ? "success"
                          : "default"
                      }
                      size="small"
                      variant="outlined"
                    />
                  </Box>
                  {accessibilityResults.textOnSecondary.recommendation && (
                    <Typography variant="body2" color="text.secondary">
                      {accessibilityResults.textOnSecondary.recommendation}
                    </Typography>
                  )}
                </Paper>
              </Stack>
            </AccordionDetails>
          </Accordion>
        </Box>
      )}

      {/* Core Style Editor */}
      <StyleEditor
        styles={styles}
        onChange={handleStyleChange}
        context={context}
        disabled={disabled}
        onReset={handleReset}
      />

      {/* Preset Selection Dialog */}
      <Dialog
        open={presetDialogOpen}
        onClose={() => setPresetDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <PresetIcon color="primary" />
            Choose Style Preset
          </Box>
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            {presetOptions.map((preset) => (
              <Grid size={{ xs: 12, sm: 6 }} key={preset.key}>
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    cursor: "pointer",
                    transition: theme.transitions.create([
                      "box-shadow",
                      "border-color",
                    ]),
                    "&:hover": {
                      boxShadow: theme.shadows[4],
                      borderColor: theme.palette.primary.main,
                    },
                  }}
                  onClick={() => handleApplyPreset(preset.key)}
                >
                  <Typography variant="h6" gutterBottom>
                    {preset.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" paragraph>
                    {preset.description}
                  </Typography>

                  {/* Color Preview */}
                  <Box sx={{ display: "flex", gap: 1, mb: 1 }}>
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        backgroundColor: preset.styles.colors.primary,
                        borderRadius: "50%",
                        border: `1px solid ${theme.palette.divider}`,
                      }}
                    />
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        backgroundColor: preset.styles.colors.secondary,
                        borderRadius: "50%",
                        border: `1px solid ${theme.palette.divider}`,
                      }}
                    />
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        backgroundColor: preset.styles.colors.accent,
                        borderRadius: "50%",
                        border: `1px solid ${theme.palette.divider}`,
                      }}
                    />
                  </Box>

                  {/* Font Preview */}
                  <Typography
                    variant="caption"
                    sx={{
                      fontFamily: preset.styles.typography.fontFamily,
                      display: "block",
                      mt: 1,
                    }}
                  >
                    Font: {preset.styles.typography.fontFamily.split(",")[0]}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPresetDialogOpen(false)}>Cancel</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        message={snackbarMessage}
      />
    </Box>
  );
};

export default EnhancedStyleEditor;
