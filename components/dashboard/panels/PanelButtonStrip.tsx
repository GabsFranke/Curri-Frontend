"use client";

import React from "react";
import { Box, Button, Tooltip, keyframes } from "@mui/material";
import { usePanelStore } from "@/store/panelStore";
import { PanelConfig } from "./types/panel.types";

interface PanelButtonStripProps {
  panels: PanelConfig[];
}

const highlightAnimation = keyframes`
  0% { border-color: rgba(25, 118, 210, 0.7); }
  50% { border-color: rgba(25, 118, 210, 0.3); }
  100% { border-color: rgba(25, 118, 210, 0.7); }
`;

const PanelButtonStrip: React.FC<PanelButtonStripProps> = ({ panels }) => {
  const { activePanel, togglePanel, highlightedPanel } = usePanelStore();

  return (
    <Box
      sx={{
        position: "absolute",
        left: "100%",
        top: "0",
        display: "flex",
        flexDirection: "column",
        zIndex: (theme) => theme.zIndex.drawer,
      }}
    >
      {panels.map((panel) => {
        const isHighlighted = highlightedPanel === panel.id;
        return (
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
                border: "solid 1px",
                borderRadius: "0 8px 8px 0",
                borderColor: "divider",
                bgcolor:
                  activePanel === panel.id
                    ? "primary.main"
                    : "background.paper",
                color:
                  activePanel === panel.id
                    ? "primary.contrastText"
                    : "text.primary",
                "&:hover": {
                  bgcolor: "background.alternate",
                  borderColor: "primary.dark",
                },
                animation: isHighlighted
                  ? `${highlightAnimation} 2.5s ease-in-out infinite`
                  : "none",
              }}
            >
              {panel.buttonText}
            </Button>
          </Tooltip>
        );
      })}
    </Box>
  );
};

export default PanelButtonStrip;
