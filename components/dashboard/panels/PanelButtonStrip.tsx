"use client";

import React from "react";
import { Box, Button, Tooltip, keyframes } from "@mui/material";
import { useTheme, Theme } from "@mui/material/styles";
import { usePanelStore } from "@/store/panelStore";
import { PanelConfig } from "./types/panel.types";
import { borderRadius, stylePatterns } from "@/styles/themeUtils";
import { getColorWithOpacity } from "@/styles/themeUtils";

interface PanelButtonStripProps {
  panels: PanelConfig[];
}

// Create animation using theme colors in the component
const getHighlightAnimation = (theme: Theme) => keyframes`
  0% { border-color: ${getColorWithOpacity(theme, "primary.main", 0.7)}; }
  50% { border-color: ${getColorWithOpacity(theme, "primary.main", 0.3)}; }
  100% { border-color: ${getColorWithOpacity(theme, "primary.main", 0.7)}; }
`;

const PanelButtonStrip: React.FC<PanelButtonStripProps> = ({ panels }) => {
  const theme = useTheme();
  const { activePanel, togglePanel, highlightedPanel } = usePanelStore();
  const highlightAnimation = getHighlightAnimation(theme);

  return (
    <Box
      sx={{
        position: "absolute",
        left: "100%",
        top: "0",
        display: "flex",
        flexDirection: "column",
        zIndex: theme.zIndex.drawer,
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
                width: theme.spacing(4),
                minWidth: theme.spacing(4),
                padding: theme.spacing(1, 0.5),
                ...(activePanel === panel.id
                  ? {
                      ...stylePatterns.card(theme),
                      border: "solid 1px",
                      borderRadius: `0 ${borderRadius.medium}px ${borderRadius.medium}px 0`,
                      borderColor: theme.palette.divider,
                    }
                  : {
                      ...stylePatterns.interactive(theme),
                      bgcolor: "background.paper",
                      color: "text.primary",
                      border: "solid 1px",
                      borderRadius: `0 ${borderRadius.medium}px ${borderRadius.medium}px 0`,
                      borderColor: theme.palette.divider,
                      "&:hover": {
                        bgcolor: "background.alternate",
                      },
                    }),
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
