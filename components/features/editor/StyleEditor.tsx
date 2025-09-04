"use client";

import React, { useCallback, useMemo } from "react";
import {
  Box,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  TextField,
  Slider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  Tooltip,
  Paper,
  Stack,
  useTheme,
  SelectChangeEvent,
  Grid,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  Refresh as RefreshIcon,
  Palette as PaletteIcon,
  TextFields as TextFieldsIcon,
  ViewModule as LayoutIcon,
  Settings as BreakpointsIcon,
} from "@mui/icons-material";
import { borderRadius } from "@/styles/themeUtils";
import {
  IStyleVariables,
  EditorContext,
  DEFAULT_STYLE_VARIABLES,
  StyleSection,
} from "@/types/style.types";

/**
 * Props for the StyleEditor component
 */
interface StyleEditorProps {
  /** Current style variables */
  styles: IStyleVariables;
  /** Callback when styles change */
  onChange: (styles: Partial<IStyleVariables>) => void;
  /** Editor context (template or cv editing) */
  context: EditorContext;
  /** Whether the editor is disabled */
  disabled?: boolean;
  /** Callback for resetting to defaults */
  onReset?: () => void;
  /** Custom title for the editor */
  title?: string;
}

/**
 * Font family options for the font selector
 */
const FONT_FAMILY_OPTIONS = [
  { label: "Inter", value: "Inter, system-ui, -apple-system, sans-serif" },
  { label: "Roboto", value: "Roboto, 'Helvetica Neue', Arial, sans-serif" },
  { label: "Open Sans", value: "'Open Sans', sans-serif" },
  { label: "Lato", value: "Lato, sans-serif" },
  { label: "Montserrat", value: "Montserrat, sans-serif" },
  { label: "Poppins", value: "Poppins, sans-serif" },
  { label: "Source Sans Pro", value: "'Source Sans Pro', sans-serif" },
  { label: "Times New Roman", value: "'Times New Roman', Times, serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Crimson Text", value: "'Crimson Text', serif" },
];

/**
 * Font weight options
 */
const FONT_WEIGHT_OPTIONS = [
  { label: "Light", value: "300" },
  { label: "Normal", value: "400" },
  { label: "Medium", value: "500" },
  { label: "Semibold", value: "600" },
  { label: "Bold", value: "700" },
];

/**
 * Utility function to convert pt/px values to slider values
 */
const fontSizeToSliderValue = (fontSize: string): number => {
  const match = fontSize.match(/(\d+(?:\.\d+)?)(pt|px)/);
  if (!match) return 11;
  const value = parseFloat(match[1]);
  const unit = match[2];
  // Convert to pt for consistent slider handling
  return unit === "px" ? value * 0.75 : value;
};

/**
 * Utility function to convert slider values to font size strings
 */
const sliderValueToFontSize = (
  value: number,
  unit: "pt" | "px" = "pt"
): string => {
  if (unit === "px") {
    return `${Math.round(value / 0.75)}px`;
  }
  return `${value}pt`;
};

/**
 * Color input component for consistent color picking
 */
interface ColorInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

const ColorInput: React.FC<ColorInputProps> = ({
  label,
  value,
  onChange,
  disabled,
}) => {
  const theme = useTheme();

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Typography
        variant="body2"
        sx={{ minWidth: "80px", fontSize: "0.875rem" }}
      >
        {label}
      </Typography>
      <Box
        sx={{
          width: 32,
          height: 32,
          backgroundColor: value,
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: borderRadius.small,
          cursor: disabled ? "not-allowed" : "pointer",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            border: "none",
            cursor: "inherit",
            opacity: 0,
          }}
        />
      </Box>
      <TextField
        size="small"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        sx={{ flex: 1, minWidth: "100px" }}
        placeholder="#000000"
      />
    </Box>
  );
};

/**
 * Main StyleEditor component
 */
export const StyleEditor: React.FC<StyleEditorProps> = ({
  styles,
  onChange,
  context,
  disabled = false,
  onReset,
  title,
}) => {
  const theme = useTheme();

  // Memoized section titles with icons
  const sectionConfig = useMemo(
    () => ({
      typography: {
        title: "Typography",
        icon: <TextFieldsIcon />,
        color: theme.palette.primary.main,
      },
      colors: {
        title: "Colors",
        icon: <PaletteIcon />,
        color: theme.palette.secondary.main,
      },
      layout: {
        title: "Layout & Spacing",
        icon: <LayoutIcon />,
        color: theme.palette.info.main,
      },
      breakpoints: {
        title: "Breakpoints",
        icon: <BreakpointsIcon />,
        color: theme.palette.warning.main,
      },
    }),
    [theme]
  );

  // Handle typography changes
  const handleTypographyChange = useCallback(
    (key: string, value: string | Record<string, string>) => {
      onChange({
        typography: {
          ...styles.typography,
          [key]: value,
        },
      });
    },
    [styles.typography, onChange]
  );

  // Handle color changes
  const handleColorChange = useCallback(
    (key: string, value: string | Record<string, string>) => {
      onChange({
        colors: {
          ...styles.colors,
          [key]: value,
        },
      });
    },
    [styles.colors, onChange]
  );

  // Handle layout changes
  const handleLayoutChange = useCallback(
    (key: string, value: string | Record<string, string>) => {
      onChange({
        layout: {
          ...styles.layout,
          [key]: value,
        },
      });
    },
    [styles.layout, onChange]
  );

  // Handle breakpoint changes
  const handleBreakpointChange = useCallback(
    (key: string, value: string) => {
      onChange({
        breakpoints: {
          ...styles.breakpoints,
          [key]: value,
        },
      });
    },
    [styles.breakpoints, onChange]
  );

  // Reset to defaults handler
  const handleReset = useCallback(
    (section?: StyleSection) => {
      if (section) {
        onChange({ [section]: DEFAULT_STYLE_VARIABLES[section] });
      } else if (onReset) {
        onReset();
      } else {
        onChange(DEFAULT_STYLE_VARIABLES);
      }
    },
    [onChange, onReset]
  );

  return (
    <Box sx={{ width: "100%" }}>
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
          {title ||
            `${context === "template" ? "Template" : "CV"} Style Editor`}
        </Typography>
        {onReset && (
          <Tooltip title="Reset all styles to defaults">
            <IconButton
              onClick={() => handleReset()}
              disabled={disabled}
              size="small"
            >
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* Typography Section */}
      <Accordion defaultExpanded sx={{ mb: 1 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {React.cloneElement(sectionConfig.typography.icon, {
              sx: { color: sectionConfig.typography.color },
            })}
            <Typography variant="subtitle1">
              {sectionConfig.typography.title}
            </Typography>
            <Tooltip title="Reset typography to defaults">
              <IconButton
                onClick={(e) => {
                  e.stopPropagation();
                  handleReset("typography");
                }}
                disabled={disabled}
                size="small"
                sx={{ ml: "auto" }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            {/* Font Family */}
            <FormControl fullWidth size="small">
              <InputLabel>Font Family</InputLabel>
              <Select
                value={styles.typography.fontFamily}
                label="Font Family"
                onChange={(e: SelectChangeEvent) =>
                  handleTypographyChange("fontFamily", e.target.value)
                }
                disabled={disabled}
              >
                {FONT_FAMILY_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    <Typography sx={{ fontFamily: option.value }}>
                      {option.label}
                    </Typography>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Font Sizes */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Font Sizes
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption">Base</Typography>
                  <Slider
                    value={fontSizeToSliderValue(
                      styles.typography.fontSize.base
                    )}
                    min={8}
                    max={16}
                    step={0.5}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(value) => sliderValueToFontSize(value)}
                    onChange={(_, value) =>
                      handleTypographyChange("fontSize", {
                        ...styles.typography.fontSize,
                        base: sliderValueToFontSize(value as number),
                      })
                    }
                    disabled={disabled}
                  />
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption">Small</Typography>
                  <Slider
                    value={fontSizeToSliderValue(
                      styles.typography.fontSize.small
                    )}
                    min={6}
                    max={14}
                    step={0.5}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(value) => sliderValueToFontSize(value)}
                    onChange={(_, value) =>
                      handleTypographyChange("fontSize", {
                        ...styles.typography.fontSize,
                        small: sliderValueToFontSize(value as number),
                      })
                    }
                    disabled={disabled}
                  />
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption">Heading 1</Typography>
                  <Slider
                    value={fontSizeToSliderValue(
                      styles.typography.fontSize.heading1
                    )}
                    min={16}
                    max={32}
                    step={1}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(value) => sliderValueToFontSize(value)}
                    onChange={(_, value) =>
                      handleTypographyChange("fontSize", {
                        ...styles.typography.fontSize,
                        heading1: sliderValueToFontSize(value as number),
                      })
                    }
                    disabled={disabled}
                  />
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption">Heading 2</Typography>
                  <Slider
                    value={fontSizeToSliderValue(
                      styles.typography.fontSize.heading2
                    )}
                    min={12}
                    max={24}
                    step={0.5}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(value) => sliderValueToFontSize(value)}
                    onChange={(_, value) =>
                      handleTypographyChange("fontSize", {
                        ...styles.typography.fontSize,
                        heading2: sliderValueToFontSize(value as number),
                      })
                    }
                    disabled={disabled}
                  />
                </Grid>
              </Grid>
            </Paper>

            {/* Font Weights */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Font Weights
              </Typography>
              <Grid container spacing={2}>
                {Object.entries(styles.typography.fontWeight).map(
                  ([key, value]) => (
                    <Grid size={{ xs: 4 }} key={key}>
                      <FormControl fullWidth size="small">
                        <InputLabel>
                          {key.charAt(0).toUpperCase() + key.slice(1)}
                        </InputLabel>
                        <Select
                          value={value}
                          label={key.charAt(0).toUpperCase() + key.slice(1)}
                          onChange={(e: SelectChangeEvent) =>
                            handleTypographyChange("fontWeight", {
                              ...styles.typography.fontWeight,
                              [key]: e.target.value,
                            })
                          }
                          disabled={disabled}
                        >
                          {FONT_WEIGHT_OPTIONS.map((option) => (
                            <MenuItem key={option.value} value={option.value}>
                              {option.label}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Grid>
                  )
                )}
              </Grid>
            </Paper>

            {/* Line Height & Letter Spacing */}
            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <TextField
                  label="Line Height"
                  value={styles.typography.lineHeight}
                  onChange={(e) =>
                    handleTypographyChange("lineHeight", e.target.value)
                  }
                  disabled={disabled}
                  size="small"
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField
                  label="Letter Spacing"
                  value={styles.typography.letterSpacing}
                  onChange={(e) =>
                    handleTypographyChange("letterSpacing", e.target.value)
                  }
                  disabled={disabled}
                  size="small"
                  fullWidth
                />
              </Grid>
            </Grid>
          </Stack>
        </AccordionDetails>
      </Accordion>

      {/* Colors Section */}
      <Accordion defaultExpanded sx={{ mb: 1 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {React.cloneElement(sectionConfig.colors.icon, {
              sx: { color: sectionConfig.colors.color },
            })}
            <Typography variant="subtitle1">
              {sectionConfig.colors.title}
            </Typography>
            <Tooltip title="Reset colors to defaults">
              <IconButton
                onClick={(e) => {
                  e.stopPropagation();
                  handleReset("colors");
                }}
                disabled={disabled}
                size="small"
                sx={{ ml: "auto" }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            {/* Primary Colors */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Primary Colors
              </Typography>
              <Stack spacing={2}>
                <ColorInput
                  label="Primary"
                  value={styles.colors.primary}
                  onChange={(value) => handleColorChange("primary", value)}
                  disabled={disabled}
                />
                <ColorInput
                  label="Secondary"
                  value={styles.colors.secondary}
                  onChange={(value) => handleColorChange("secondary", value)}
                  disabled={disabled}
                />
                <ColorInput
                  label="Accent"
                  value={styles.colors.accent}
                  onChange={(value) => handleColorChange("accent", value)}
                  disabled={disabled}
                />
              </Stack>
            </Paper>

            {/* Text Colors */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Text Colors
              </Typography>
              <Stack spacing={2}>
                <ColorInput
                  label="Primary"
                  value={styles.colors.text.primary}
                  onChange={(value) =>
                    handleColorChange("text", {
                      ...styles.colors.text,
                      primary: value,
                    })
                  }
                  disabled={disabled}
                />
                <ColorInput
                  label="Secondary"
                  value={styles.colors.text.secondary}
                  onChange={(value) =>
                    handleColorChange("text", {
                      ...styles.colors.text,
                      secondary: value,
                    })
                  }
                  disabled={disabled}
                />
                <ColorInput
                  label="Disabled"
                  value={styles.colors.text.disabled}
                  onChange={(value) =>
                    handleColorChange("text", {
                      ...styles.colors.text,
                      disabled: value,
                    })
                  }
                  disabled={disabled}
                />
              </Stack>
            </Paper>

            {/* Background Colors */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Background Colors
              </Typography>
              <Stack spacing={2}>
                <ColorInput
                  label="Primary"
                  value={styles.colors.background.primary}
                  onChange={(value) =>
                    handleColorChange("background", {
                      ...styles.colors.background,
                      primary: value,
                    })
                  }
                  disabled={disabled}
                />
                <ColorInput
                  label="Secondary"
                  value={styles.colors.background.secondary}
                  onChange={(value) =>
                    handleColorChange("background", {
                      ...styles.colors.background,
                      secondary: value,
                    })
                  }
                  disabled={disabled}
                />
                <ColorInput
                  label="Paper"
                  value={styles.colors.background.paper}
                  onChange={(value) =>
                    handleColorChange("background", {
                      ...styles.colors.background,
                      paper: value,
                    })
                  }
                  disabled={disabled}
                />
              </Stack>
            </Paper>

            {/* Border Color */}
            <ColorInput
              label="Border"
              value={styles.colors.border}
              onChange={(value) => handleColorChange("border", value)}
              disabled={disabled}
            />
          </Stack>
        </AccordionDetails>
      </Accordion>

      {/* Layout Section */}
      <Accordion defaultExpanded sx={{ mb: 1 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {React.cloneElement(sectionConfig.layout.icon, {
              sx: { color: sectionConfig.layout.color },
            })}
            <Typography variant="subtitle1">
              {sectionConfig.layout.title}
            </Typography>
            <Tooltip title="Reset layout to defaults">
              <IconButton
                onClick={(e) => {
                  e.stopPropagation();
                  handleReset("layout");
                }}
                disabled={disabled}
                size="small"
                sx={{ ml: "auto" }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            {/* Margins */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Margins
              </Typography>
              <Grid container spacing={2}>
                {Object.entries(styles.layout.margin).map(([key, value]) => (
                  <Grid size={{ xs: 4 }} key={key}>
                    <TextField
                      label={key.charAt(0).toUpperCase() + key.slice(1)}
                      value={value}
                      onChange={(e) =>
                        handleLayoutChange("margin", {
                          ...styles.layout.margin,
                          [key]: e.target.value,
                        })
                      }
                      disabled={disabled}
                      size="small"
                      fullWidth
                    />
                  </Grid>
                ))}
              </Grid>
            </Paper>

            {/* Padding */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Padding
              </Typography>
              <Grid container spacing={2}>
                {Object.entries(styles.layout.padding).map(([key, value]) => (
                  <Grid size={{ xs: 4 }} key={key}>
                    <TextField
                      label={key.charAt(0).toUpperCase() + key.slice(1)}
                      value={value}
                      onChange={(e) =>
                        handleLayoutChange("padding", {
                          ...styles.layout.padding,
                          [key]: e.target.value,
                        })
                      }
                      disabled={disabled}
                      size="small"
                      fullWidth
                    />
                  </Grid>
                ))}
              </Grid>
            </Paper>

            {/* Spacing */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Spacing Scale
              </Typography>
              <Grid container spacing={2}>
                {Object.entries(styles.layout.spacing).map(([key, value]) => (
                  <Grid size={{ xs: 12 / 5 }} key={key}>
                    <TextField
                      label={key.toUpperCase()}
                      value={value}
                      onChange={(e) =>
                        handleLayoutChange("spacing", {
                          ...styles.layout.spacing,
                          [key]: e.target.value,
                        })
                      }
                      disabled={disabled}
                      size="small"
                      fullWidth
                    />
                  </Grid>
                ))}
              </Grid>
            </Paper>

            {/* Border Properties */}
            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <TextField
                  label="Border Radius"
                  value={styles.layout.borderRadius}
                  onChange={(e) =>
                    handleLayoutChange("borderRadius", e.target.value)
                  }
                  disabled={disabled}
                  size="small"
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField
                  label="Border Width"
                  value={styles.layout.borderWidth}
                  onChange={(e) =>
                    handleLayoutChange("borderWidth", e.target.value)
                  }
                  disabled={disabled}
                  size="small"
                  fullWidth
                />
              </Grid>
            </Grid>
          </Stack>
        </AccordionDetails>
      </Accordion>

      {/* Breakpoints Section - Only show in template context */}
      {context === "template" && (
        <Accordion sx={{ mb: 1 }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {React.cloneElement(sectionConfig.breakpoints.icon, {
                sx: { color: sectionConfig.breakpoints.color },
              })}
              <Typography variant="subtitle1">
                {sectionConfig.breakpoints.title}
              </Typography>
              <Tooltip title="Reset breakpoints to defaults">
                <IconButton
                  onClick={(e) => {
                    e.stopPropagation();
                    handleReset("breakpoints");
                  }}
                  disabled={disabled}
                  size="small"
                  sx={{ ml: "auto" }}
                >
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            <Grid container spacing={2}>
              {Object.entries(styles.breakpoints).map(([key, value]) => (
                <Grid size={{ xs: 4 }} key={key}>
                  <TextField
                    label={key.charAt(0).toUpperCase() + key.slice(1)}
                    value={value}
                    onChange={(e) =>
                      handleBreakpointChange(key, e.target.value)
                    }
                    disabled={disabled}
                    size="small"
                    fullWidth
                    helperText={`${key} screen width`}
                  />
                </Grid>
              ))}
            </Grid>
          </AccordionDetails>
        </Accordion>
      )}
    </Box>
  );
};

export default StyleEditor;
