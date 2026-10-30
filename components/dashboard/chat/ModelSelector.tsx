"use client";

import React, { useState, useRef } from "react";
import {
  MenuItem,
  Box,
  Typography,
  Chip,
  Paper,
  Popper,
  ClickAwayListener,
  MenuList,
  Button,
} from "@mui/material";
import { Check as CheckIcon } from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";
import { useModelConfig } from "@/hooks/useModelConfig";

interface ModelSelectorProps {
  selectedModelGroup: "fast" | "quality";
  selectedModelId?: string;
  onModelChange: (modelId: string) => void;
  disabled?: boolean;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  selectedModelGroup,
  selectedModelId,
  onModelChange,
  disabled = false,
}) => {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const { getModelById, getFastModels, getQualityModels } = useModelConfig();

  const availableModels =
    selectedModelGroup === "fast" ? getFastModels() : getQualityModels();

  const handleClose = (event: Event | React.SyntheticEvent) => {
    if (
      anchorRef.current &&
      anchorRef.current.contains(event.target as HTMLElement)
    ) {
      return;
    }
    setOpen(false);
  };

  const handleModelSelect = (modelId: string) => {
    onModelChange(modelId);
    setOpen(false);
  };

  const currentModel = getModelById(selectedModelId || "");

  return (
    <>
      <Button
        ref={anchorRef}
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        aria-controls={open ? "model-menu" : undefined}
        aria-haspopup="true"
        aria-expanded={open ? "true" : undefined}
        sx={{
          p: 0,
          m: 0,
          minWidth: "auto",
          "&:hover": {
            backgroundColor: "transparent",
          },
        }}
      >
        <Chip
          label={currentModel?.name || "Select Model"}
          size="small"
          variant="outlined"
          sx={{
            height: 24,
            fontSize: theme.typography.caption.fontSize,
            borderColor: "transparent",
            borderRadius: theme.spacing(0.5),
            backgroundColor: theme.palette.action.selected,
            "&:hover": {
              borderColor: theme.palette.primary.dark,
            },
          }}
        />
      </Button>

      <Popper
        open={open}
        anchorEl={anchorRef.current}
        placement="top-start"
        modifiers={[
          {
            name: "flip",
            enabled: true,
            options: {
              fallbackPlacements: ["top-end", "bottom-start", "bottom-end"],
            },
          },
          {
            name: "preventOverflow",
            enabled: true,
            options: {
              boundary: "viewport",
              padding: 8,
            },
          },
          { name: "offset", options: { offset: [0, 8] } },
        ]}
        // Inside the options menu, not portalled, so the phone sheet's focus trap keeps it.
        disablePortal
        sx={{ zIndex: 1300 }}
      >
        <Paper
          sx={{
            width: 400,
            maxHeight: 560,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <ClickAwayListener onClickAway={handleClose}>
            <MenuList
              id="model-menu"
              sx={{ 
                py: 0.5, 
                flex: 1, 
                overflowY: "auto",
                overflowX: "hidden",
                "&::-webkit-scrollbar": {
                  width: "8px",
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: "transparent",
                },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: theme.palette.action.hover,
                  borderRadius: "4px",
                  "&:hover": {
                    backgroundColor: theme.palette.action.selected,
                  },
                },
              }}
            >
              {availableModels.map((model) => (
                <MenuItem
                  key={model.id}
                  onClick={() => handleModelSelect(model.id)}
                  sx={{
                    py: 1.5,
                    px: 2,
                    backgroundColor:
                      selectedModelId === model.id
                        ? theme.palette.primary.main + "15"
                        : "transparent",
                    "&:hover": {
                      backgroundColor:
                        selectedModelId === model.id
                          ? theme.palette.primary.main + "20"
                          : theme.palette.action.hover,
                    },
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 1.5,
                      width: "100%",
                    }}
                  >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={500}>
                        {model.name}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          display: "block",
                          lineHeight: 1.4,
                          mt: 0.25,
                        }}
                      >
                        {model.providerName}
                      </Typography>
                    </Box>
                    {selectedModelId === model.id && (
                      <CheckIcon
                        fontSize="small"
                        sx={{
                          color: theme.palette.primary.main,
                          flexShrink: 0,
                          mt: 0.5,
                        }}
                      />
                    )}
                  </Box>
                </MenuItem>
              ))}
            </MenuList>
          </ClickAwayListener>
        </Paper>
      </Popper>
    </>
  );
};
