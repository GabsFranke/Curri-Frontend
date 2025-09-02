import React from "react";
import { Drawer, Box, IconButton, Typography, useTheme } from "@mui/material";
import { ChevronLeft } from "@mui/icons-material";
import { usePanelStore } from "@/store/panelStore";
import { stylePatterns } from "@/styles/themeUtils";

interface PanelDrawerProps {
  panelId: string;
  title: string;
  width: number | string;
  children: React.ReactNode;
}

const PanelDrawer: React.FC<PanelDrawerProps> = ({
  panelId,
  title,
  width,
  children,
}) => {
  const theme = useTheme();
  const { isPanelOpen, togglePanel } = usePanelStore();
  const open = isPanelOpen(panelId);

  return (
    <Drawer
      variant="persistent"
      anchor="left"
      open={open}
      sx={{
        width: open ? width : 0,
        maxWidth: "90vw",
        flexShrink: 1,
        flexGrow: 1,
        zIndex: theme.zIndex.drawer,
        "& .MuiDrawer-paper": {
          boxSizing: "border-box",
          position: "relative",
          border: "none",
          borderRight: 1,
          borderColor: "divider",
          transition: theme.transitions.create("width", {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
          overflowX: "hidden",
        },
      }}
    >
      <Box
        sx={{
          ...stylePatterns.header(theme),
          p: theme.spacing(1),
          height: "48px",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        <IconButton onClick={() => togglePanel(panelId)} size="small">
          <ChevronLeft />
        </IconButton>
      </Box>
      <Box sx={{ flexGrow: 1, overflow: "auto" }}>{children}</Box>
    </Drawer>
  );
};

export default PanelDrawer;
