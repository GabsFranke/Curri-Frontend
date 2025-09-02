"use client";

import React from "react";
import { Box, IconButton, Tooltip, keyframes } from "@mui/material";
import { useTheme, Theme } from "@mui/material/styles";
import { usePanelStore } from "@/store/panelStore";
import { PanelConfig } from "./types/panel.types";

interface PanelButtonStripProps {
  panels: PanelConfig[];
}

// Create animation using theme colors in the component
const getHighlightAnimation = (theme: Theme) => keyframes`
  0% { 
    borderColor: ${theme.palette.primary.main}; 
    boxShadow: 0 0 0 2px ${theme.palette.primary.main}30;
  }
  50% { 
    borderColor: ${theme.palette.primary.light}; 
    boxShadow: 0 0 0 4px ${theme.palette.primary.main}20;
  }
  100% { 
    borderColor: ${theme.palette.primary.main}; 
    boxShadow: 0 0 0 2px ${theme.palette.primary.main}30;
  }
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
        top: "48px",
        display: "flex",
        flexDirection: "column",
        zIndex: theme.zIndex.drawer,
        gap: 0.01,
      }}
    >
      {panels.map((panel) => {
        const isActive = activePanel === panel.id;
        const isHighlighted = highlightedPanel === panel.id;
        const IconComponent = panel.icon;

        return (
          <Tooltip title={panel.title} placement="right" key={panel.id} arrow>
            <IconButton
              onClick={() => togglePanel(panel.id)}
              disableRipple
              sx={{
                width: 24,
                height: 44,
                borderRadius: "0 6px 6px 0",
                border: "1px solid",
                transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                position: "relative",
                // Override MUI IconButton default styles
                "&.MuiIconButton-root": {
                  ...(isActive
                    ? {
                        backgroundColor: `${theme.palette.primary.main} !important`,
                        borderColor: theme.palette.primary.main,
                        color: theme.palette.primary.contrastText,
                        boxShadow:
                          theme.palette.mode === "light"
                            ? "0 4px 12px rgba(245, 158, 11, 0.3)"
                            : "0 4px 12px rgba(251, 191, 36, 0.4)",
                        "&:hover": {
                          backgroundColor: `${theme.palette.primary.dark} !important`,
                          borderColor: theme.palette.primary.dark,
                          transform: "translateX(4px)",
                          boxShadow:
                            theme.palette.mode === "light"
                              ? "0 6px 12px rgba(245, 158, 11, 0.4)"
                              : "0 6px 12px rgba(251, 191, 36, 0.5)",
                        },
                      }
                    : {
                        backgroundColor: `${theme.palette.background.paper} !important`,
                        borderColor: theme.palette.divider,
                        color: theme.palette.text.secondary,
                        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)",
                        "&:hover": {
                          backgroundColor: `${theme.palette.background.paper} !important`,
                          borderColor: theme.palette.primary.main,
                          color: theme.palette.primary.main,
                          transform: "translateX(2px)",
                          boxShadow:
                            theme.palette.mode === "light"
                              ? "0 4px 12px rgba(245, 158, 11, 0.15)"
                              : "0 4px 12px rgba(251, 191, 36, 0.2)",
                        },
                      }),
                },
                animation: isHighlighted
                  ? `${highlightAnimation} 2s ease-in-out infinite`
                  : "none",
              }}
            >
              <IconComponent
                sx={{
                  fontSize: 20,
                  transition: "transform 0.2s ease-in-out",
                  transform: isActive ? "scale(1.1)" : "scale(1)",
                }}
              />
            </IconButton>
          </Tooltip>
        );
      })}
    </Box>
  );
};

export default PanelButtonStrip;
