"use client";

import React from "react";
import { Box, Button, Tooltip } from "@mui/material";
import { usePanelStore } from "@/store/panelStore";
import { PanelConfig } from "./types/panel.types";

interface PanelButtonStripProps {
  panels: PanelConfig[];
}

const PanelButtonStrip: React.FC<PanelButtonStripProps> = ({ panels }) => {
  const { activePanel, togglePanel } = usePanelStore();

  return (
    <Box
      sx={{
        position: "absolute",
        left: "100%",
        top: "0",
        display: "flex",
        flexDirection: "column",
        gap: 1,
        zIndex: (theme) => theme.zIndex.drawer,
      }}
    >
      {panels.map((panel) => (
        <Tooltip title={panel.title} placement="right" key={panel.id}>
          <Button
            variant={activePanel === panel.id ? "contained" : "outlined"}
            onClick={() => togglePanel(panel.id)}
            sx={{
              writingMode: "vertical-rl",
              textOrientation: "mixed",
              height: "120px",
              width: "32px",
              minWidth: "32px",
              padding: "8px 4px",
              borderRadius: "0 8px 8px 0",
              borderColor: "divider",
              bgcolor:
                activePanel === panel.id ? "primary.main" : "background.paper",
              color:
                activePanel === panel.id
                  ? "primary.contrastText"
                  : "text.primary",
              "&:hover": {
                bgcolor:
                  activePanel === panel.id ? "primary.dark" : "action.hover",
              },
            }}
          >
            {panel.buttonText}
          </Button>
        </Tooltip>
      ))}
    </Box>
  );
};

export default PanelButtonStrip;
