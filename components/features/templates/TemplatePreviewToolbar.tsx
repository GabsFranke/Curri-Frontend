"use client";

import React, { useCallback } from "react";
import {
  Box,
  Toolbar,
  IconButton,
  Tooltip,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Paper,
  useTheme,
  SelectChangeEvent,
} from "@mui/material";
import {
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  FitScreen as FitScreenIcon,
} from "@mui/icons-material";
import {
  useTemplatePreviewStore,
  useTemplatePreviewStoreInstance,
} from "@/store/templatePreview/TemplatePreviewProvider";
import {
  selectZoom,
  selectShowToolbar,
} from "@/store/templatePreview/selectors";
import { ZOOM_LEVELS, ZoomLevel } from "@/store/cvPreview/types"; // Reusing types for consistency

/**
 * Toolbar for the Template Preview component.
 * A simplified version of the CV Preview toolbar, focused on zoom controls.
 */
export const TemplatePreviewToolbar: React.FC = () => {
  const theme = useTheme();

  // Get state and actions from the TemplatePreviewStore
  const showToolbar = useTemplatePreviewStore(selectShowToolbar);
  const zoomLevel = useTemplatePreviewStore(selectZoom);
  const storeInstance = useTemplatePreviewStoreInstance();
  const { setZoom, zoomIn, zoomOut, resetZoom } = storeInstance.getState();

  const canZoomIn = React.useMemo(() => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoomLevel);
    return currentIndex < ZOOM_LEVELS.length - 1;
  }, [zoomLevel]);

  const canZoomOut = React.useMemo(() => {
    const currentIndex = ZOOM_LEVELS.indexOf(zoomLevel);
    return currentIndex > 0;
  }, [zoomLevel]);

  const handleZoomChange = useCallback(
    (event: SelectChangeEvent<string>) => {
      setZoom(parseFloat(event.target.value) as ZoomLevel);
    },
    [setZoom]
  );

  if (!showToolbar) {
    return null;
  }

  return (
    <Paper
      elevation={1}
      sx={{
        borderRadius: 0,
        borderBottom: `1px solid ${theme.palette.divider}`,
      }}
    >
      <Toolbar variant="dense" sx={{ minHeight: 48, px: 2 }}>
        {/* Zoom Control */}
        <FormControl size="small" sx={{ minWidth: 80, mr: 2 }}>
          <InputLabel>Zoom</InputLabel>
          <Select
            value={zoomLevel.toString()}
            label="Zoom"
            onChange={handleZoomChange}
          >
            {ZOOM_LEVELS.map((level) => (
              <MenuItem key={level} value={level.toString()}>
                {Math.round(level * 100)}%
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Box sx={{ display: "flex", gap: 1, mr: 2 }}>
          <Tooltip title="Zoom Out">
            <IconButton size="small" onClick={zoomOut} disabled={!canZoomOut}>
              <ZoomOutIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Reset Zoom">
            <IconButton size="small" onClick={resetZoom}>
              <FitScreenIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Zoom In">
            <IconButton size="small" onClick={zoomIn} disabled={!canZoomIn}>
              <ZoomInIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </Toolbar>
    </Paper>
  );
};

export default TemplatePreviewToolbar;
