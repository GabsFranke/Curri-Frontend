"use client";

import React, { useCallback, useMemo } from "react";
import {
  Box,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  IconButton,
  Tooltip,
  Paper,
  Stack,
  useTheme,
  Chip,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  Refresh as RefreshIcon,
  Palette as PaletteIcon,
  TextFields as TextFieldsIcon,
  ViewModule as LayoutIcon,
} from "@mui/icons-material";
import {
  StyleVariables,
  StyleVariableSection,
  EditorContext,
} from "@/types/style.types";
import { DynamicStyleControl } from "./controls/DynamicStyleControls";
import { getControlType, StyleControlConfig } from "@/utils/styleControlUtils";
import { useDebouncedStyleChange } from "./styleUtils";
import { updateAtPath, parsePathString } from "@/utils/immutability";

/**
 * Props for the StyleEditor component
 */
interface StyleEditorProps {
  /** Current style variables (dynamic structure) */
  styles: StyleVariables;
  /** Template style variables (used for section-specific resets) */
  templateStyles?: StyleVariables;
  /** Callback when styles change */
  onChange: (styles: Partial<StyleVariables>) => void;
  /** Editor context (template or cv editing) */
  context: EditorContext;
  /** Whether the editor is disabled */
  disabled?: boolean;
  /** Callback for resetting to defaults */
  onReset?: () => void;
  /** Custom title for the editor */
  title?: string;
  /** Debounce delay for rapid changes (default: 300ms) */
  debounceMs?: number;
}

/**
 * Memoized individual style control to prevent unnecessary re-renders
 */
interface StyleControlProps {
  controlKey: string;
  config: StyleControlConfig;
  value: string | number;
  onValueChange: (key: string, newValue: string | number) => void;
  disabled?: boolean;
}

const StyleControl = React.memo<StyleControlProps>(
  ({ controlKey, config, value, onValueChange, disabled }) => {
    const handleChange = useCallback(
      (newValue: string | number) => {
        onValueChange(controlKey, newValue);
      },
      [controlKey, onValueChange]
    );

    return (
      <Box>
        <DynamicStyleControl
          config={config}
          value={value}
          onChange={handleChange}
          disabled={disabled}
        />
      </Box>
    );
  },
  (prev, next) => {
    return (
      prev.controlKey === next.controlKey &&
      prev.value === next.value &&
      prev.disabled === next.disabled &&
      JSON.stringify(prev.config) === JSON.stringify(next.config)
    );
  }
);

StyleControl.displayName = "StyleControl";

/**
 * Recursive component to render a style section with nested controls
 * Memoized for performance optimization
 */
interface StyleSectionProps {
  sectionName: string;
  sectionData: StyleVariableSection;
  onSectionChange: (
    path: string,
    value: string | number | StyleVariableSection
  ) => void;
  disabled?: boolean;
  level?: number;
}

const StyleSection = React.memo<StyleSectionProps>(
  ({ sectionName, sectionData, onSectionChange, disabled, level = 0 }) => {
    const theme = useTheme();

    // Separate primitive values from nested objects
    const primitiveEntries = Object.entries(sectionData).filter(
      ([, value]) => typeof value === "string" || typeof value === "number"
    );

    const nestedEntries = Object.entries(sectionData).filter(
      ([, value]) => typeof value === "object" && value !== null
    );

    const handleValueChange = useCallback(
      (key: string, newValue: string | number) => {
        const fullPath =
          level === 0 ? `${sectionName}.${key}` : `${sectionName}.${key}`;
        onSectionChange(fullPath, newValue);
      },
      [sectionName, onSectionChange, level]
    );

    const handleNestedChange = useCallback(
      (
        nestedPath: string,
        newValue: string | number | StyleVariableSection
      ) => {
        onSectionChange(nestedPath, newValue);
      },
      [onSectionChange]
    );

    return (
      <Box>
        {/* Render primitive controls first */}
        {primitiveEntries.length > 0 && (
          <Stack spacing={2} sx={{ mb: nestedEntries.length > 0 ? 3 : 0 }}>
            {primitiveEntries.map(([key, value]) => {
              // TypeScript guard: primitiveEntries filters for string | number
              const primitiveValue = value as string | number;
              const config = getControlType(key, primitiveValue);

              return (
                <StyleControl
                  key={key}
                  controlKey={key}
                  config={config}
                  value={primitiveValue}
                  onValueChange={handleValueChange}
                  disabled={disabled}
                />
              );
            })}
          </Stack>
        )}

        {/* Render nested sections as sub-accordions */}
        {nestedEntries.map(([key, value]) => (
          <Box key={key} sx={{ mb: 2 }}>
            <Accordion
              sx={{
                backgroundColor:
                  level > 0
                    ? theme.palette.background.alternate
                    : theme.palette.background.paper,
                border: `1px solid ${theme.palette.divider}`,
                "&:before": { display: "none" },
              }}
            >
              <AccordionSummary
                expandIcon={<ExpandMoreIcon />}
                sx={{
                  backgroundColor:
                    level > 0
                      ? theme.palette.background.default
                      : theme.palette.background.alternate,
                  minHeight: 48,
                  "& .MuiAccordionSummary-content": {
                    alignItems: "center",
                    gap: 1,
                  },
                }}
              >
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  {key
                    .replace(/([A-Z])/g, " $1") // Add space before capital letters for camelCase
                    .replace(/^./, (str) => str.toUpperCase()) // Capitalize first letter
                    .trim()}
                </Typography>
                <Chip
                  label={
                    Object.keys(
                      value as Record<
                        string,
                        string | number | StyleVariableSection
                      >
                    ).length
                  }
                  size="small"
                  variant="outlined"
                  sx={{ ml: "auto", mr: 2 }}
                />
              </AccordionSummary>
              <AccordionDetails sx={{ pt: 2 }}>
                <StyleSection
                  sectionName={
                    level === 0
                      ? `${sectionName}.${key}`
                      : `${sectionName}.${key}`
                  }
                  sectionData={value as StyleVariableSection}
                  onSectionChange={handleNestedChange}
                  disabled={disabled}
                  level={level + 1}
                />
              </AccordionDetails>
            </Accordion>
          </Box>
        ))}
      </Box>
    );
  },
  (prev, next) => {
    return (
      prev.sectionName === next.sectionName &&
      prev.disabled === next.disabled &&
      prev.level === next.level &&
      JSON.stringify(prev.sectionData) === JSON.stringify(next.sectionData)
    );
  }
);

StyleSection.displayName = "StyleSection";

/**
 * Main StyleEditor component with dynamic rendering
 */
export const StyleEditor: React.FC<StyleEditorProps> = ({
  styles,
  onChange,
  context = "cv",
  disabled = false,
  onReset,
  title,
  debounceMs = 300,
}) => {
  const theme = useTheme();

  // Use debounced changes for performance
  const { debouncedCallback: debouncedOnChange, debouncedPathUpdate } =
    useDebouncedStyleChange(onChange, debounceMs);

  // Handle style changes with proper path resolution - PERFORMANCE OPTIMIZED
  const handleStyleChange = useCallback(
    (path: string, newValue: string | number | StyleVariableSection) => {
      // For primitive values, use the path-based update to prevent stale closures
      if (typeof newValue === "string" || typeof newValue === "number") {
        debouncedPathUpdate(path, newValue);
      } else {
        // For complex objects, fall back to the full update method
        const pathParts = parsePathString(path);
        const partialUpdate = updateAtPath(
          {} as StyleVariables,
          pathParts,
          newValue
        );
        debouncedOnChange(partialUpdate);
      }
    },
    [debouncedOnChange, debouncedPathUpdate] // ✅ No styles dependency to prevent stale closures
  );

  // Calculate statistics for each section - memoized separately for performance
  const typographyStats = useMemo(() => {
    const calculateDepth = (obj: StyleVariableSection): number => {
      let count = 0;
      const traverse = (current: StyleVariableSection) => {
        Object.values(current).forEach((value) => {
          count++;
          if (typeof value === "object" && value !== null) {
            traverse(value as StyleVariableSection);
          }
        });
      };
      traverse(obj);
      return count;
    };
    return calculateDepth(styles.typography);
  }, [styles.typography]);

  const colorsStats = useMemo(() => {
    const calculateDepth = (obj: StyleVariableSection): number => {
      let count = 0;
      const traverse = (current: StyleVariableSection) => {
        Object.values(current).forEach((value) => {
          count++;
          if (typeof value === "object" && value !== null) {
            traverse(value as StyleVariableSection);
          }
        });
      };
      traverse(obj);
      return count;
    };
    return calculateDepth(styles.colors);
  }, [styles.colors]);

  const layoutStats = useMemo(() => {
    const calculateDepth = (obj: StyleVariableSection): number => {
      let count = 0;
      const traverse = (current: StyleVariableSection) => {
        Object.values(current).forEach((value) => {
          count++;
          if (typeof value === "object" && value !== null) {
            traverse(value as StyleVariableSection);
          }
        });
      };
      traverse(obj);
      return count;
    };
    return calculateDepth(styles.layout);
  }, [styles.layout]);

  const totalStats = useMemo(() => {
    return typographyStats + colorsStats + layoutStats;
  }, [typographyStats, colorsStats, layoutStats]);

  return (
    <Paper sx={{ p: 3, height: "100%", overflow: "auto" }}>
      {/* Header */}
      <Box
        sx={{
          mb: 3,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          {title ||
            `${context === "template" ? "Template" : "CV"} Style Editor`}
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography variant="caption" color="text.secondary">
            {totalStats} properties
          </Typography>
          {onReset && (
            <Tooltip title="Reset to defaults">
              <IconButton
                size="small"
                onClick={onReset}
                disabled={disabled}
                sx={{ ml: 1 }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Box>

      {/* Main sections */}
      <Stack spacing={2}>
        {/* Typography Section */}
        <Accordion
          defaultExpanded
          sx={{
            backgroundColor: theme.palette.background.paper,
            border: `1px solid ${theme.palette.divider}`,
            "&:before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            sx={{
              backgroundColor: theme.palette.primary.main,
              color: theme.palette.primary.contrastText,
              minHeight: 56,
              "& .MuiAccordionSummary-content": {
                alignItems: "center",
                gap: 2,
              },
            }}
          >
            <TextFieldsIcon />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Typography
            </Typography>
            <Chip
              label={typographyStats}
              size="small"
              sx={{
                ml: "auto",
                mr: 2,
                backgroundColor: theme.palette.primary.light,
                color: theme.palette.primary.contrastText,
              }}
            />
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 3, pb: 3 }}>
            <StyleSection
              sectionName="typography"
              sectionData={styles.typography}
              onSectionChange={handleStyleChange}
              disabled={disabled}
            />
          </AccordionDetails>
        </Accordion>

        {/* Colors Section */}
        <Accordion
          sx={{
            backgroundColor: theme.palette.background.paper,
            border: `1px solid ${theme.palette.divider}`,
            "&:before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            sx={{
              backgroundColor: theme.palette.secondary.main,
              color: theme.palette.secondary.contrastText,
              minHeight: 56,
              "& .MuiAccordionSummary-content": {
                alignItems: "center",
                gap: 2,
              },
            }}
          >
            <PaletteIcon />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Colors
            </Typography>
            <Chip
              label={colorsStats}
              size="small"
              sx={{
                ml: "auto",
                mr: 2,
                backgroundColor: theme.palette.secondary.light,
                color: theme.palette.secondary.contrastText,
              }}
            />
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 3, pb: 3 }}>
            <StyleSection
              sectionName="colors"
              sectionData={styles.colors}
              onSectionChange={handleStyleChange}
              disabled={disabled}
            />
          </AccordionDetails>
        </Accordion>

        {/* Layout Section */}
        <Accordion
          sx={{
            backgroundColor: theme.palette.background.paper,
            border: `1px solid ${theme.palette.divider}`,
            "&:before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            sx={{
              backgroundColor: theme.palette.info.main,
              color: theme.palette.info.contrastText,
              minHeight: 56,
              "& .MuiAccordionSummary-content": {
                alignItems: "center",
                gap: 2,
              },
            }}
          >
            <LayoutIcon />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Layout
            </Typography>
            <Chip
              label={layoutStats}
              size="small"
              sx={{
                ml: "auto",
                mr: 2,
                backgroundColor: theme.palette.info.light,
                color: theme.palette.info.contrastText,
              }}
            />
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 3, pb: 3 }}>
            <StyleSection
              sectionName="layout"
              sectionData={styles.layout}
              onSectionChange={handleStyleChange}
              disabled={disabled}
            />
          </AccordionDetails>
        </Accordion>
      </Stack>
    </Paper>
  );
};

export default StyleEditor;
